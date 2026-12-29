"""Independent audit for appended placed drawing forms.
Never execute a content stream, copy a full source into the release,
or infer correctness from the migration program's confidence.
"""
from copy_stage import *
from plate_compare import render,mask,f1,compare,shape,owners,table,preserved,changed
from pypdf.generic import ContentStream
import logging,numpy as np
logging.getLogger('pypdf').setLevel(logging.CRITICAL)
w=base/'wrappers'
def dictionaries(x):
    if not x or len(x)>50000:raise ValueError('wrapper stream length')
    stream=ContentStream(None,None);stream.set_data(x)
    return stream.operations
def look(doc,ref,token):
    fmt,value=doc.xref_get_key(ref,'Resources/XObject'+str(token))
    if fmt!='xref':return
    obj=int(value.split()[0])
    if doc.xref_get_key(obj,'Subtype')!=('name','/Form'):return
    return obj
def envelope(p):
    if p.rotation or p.rect.width>1600 or p.rect.height>1600:return
    d=p.parent;refs=p.get_contents()
    if len(refs)<3:return
    first=d.xref_stream(refs[0])
    if not first or len(first)>512 or first.strip()!=b'q':return
    tail=d.xref_stream(refs[-1])
    if len(tail)>50000 or not b'Do'in tail:return
    records=dictionaries(tail)
    if [k for _,k in records]!=[b'Q',b'q',b'cm',b'Do',b'Q']:return
    ref=look(d,p.xref,records[-2][0][0])
    if not ref:return
    page=dictionaries(d.xref_stream(ref))
    if [k for _,k in page]!=[b'q',b'cm',b'Do',b'Q']:return
    inner=look(d,ref,page[-2][0][0])
    if not inner or d.xref_get_key(inner,'PSPDF:V')[0]!='int':return
    return refs[1:-1]
def locator(p,refs):
    d=p.parent
    return (tuple(p.mediabox),tuple(p.cropbox),tuple(p.rect),p.rotation,
        tuple(sha(d.xref_stream(ref))for ref in refs),sha(base_text(p).encode('utf8')))
def detach(doc,i,refs,retire=True):
    page=doc[i]
    # Removing only the drawing program leaves a transparency group
    # active in some renderers. Delete the added resource on this page
    # alone, never mutate the edition or a shared resources dictionary.
    if retire:
        tail=dictionaries(doc.xref_stream(page.get_contents()[-1]))
        tag=str(tail[-2][0][0])
        if not re.fullmatch('/[a-zA-Z0-9_-]{1,40}',tag):raise ValueError("resource")
        if any(re.search(re.escape(tag.encode())+rb'(?![a-zA-Z0-9_-])',doc.xref_stream(k))for k in refs):
            raise ValueError("shared command")
        def duplicate(x,key):
            t,s=doc.xref_get_key(x,key)
            if t=='xref':s=doc.xref_object(int(s.split()[0]),compressed=True)
            elif t!='dict':raise ValueError("shared dictionary")
            m=doc.get_new_xref()
            doc.update_object(m,s)
            doc.xref_set_key(x,key,str(m)+' 0 R')
            return m
        result=duplicate(duplicate(page.xref,'Resources'),'XObject')
        doc.xref_set_key(result,tag[1:],'null')
    doc.xref_set_key(page.xref,'Contents','['+' '.join('%d 0 R'%r for r in refs)+']')
def fixtures(source,target):
    a=fitz.open(source);b=fitz.open(target)
    picks={};fail=[]
    for p in a:
        try:r=envelope(p)
        except (ValueError,RuntimeError,IndexError,TypeError,KeyError):fail.append(p.number);continue
        if r:picks[p.number]=r
    if not picks:
        a.close();b.close()
        return {},fail
    parked=fitz.open(source)
    for i,refs in list(picks.items()):
        try:
            detach(parked,i,refs,False)
            detach(a,i,refs)
        except (ValueError,RuntimeError):fail.append(i);del picks[i]
    hidden=fitz.open(stream=parked.tobytes(no_new_id=True),filetype="pdf");parked.close()
    plain=fitz.open(stream=a.tobytes(no_new_id=True),filetype="pdf");a.close()
    x=[locator(p,p.get_contents())for p in plain];y=[locator(p,p.get_contents())for p in b]
    suggested=list(owners([shape(p)for p in plain],[shape(p)for p in b]))
    with fitz.open(source)as a:
        outcomes={}
        for i in picks:
            record=outcomes[i]=dict(source=i,state='empty',owner=None,neighbor=None)
            ink=render(a[i]);blank=render(plain[i])
            delta=changed(render(hidden[i]),blank)
            record['unusedResourcePeak']=int(delta.max())
            count=int(mask(ink,blank).sum())
            record['size']=count
            if count<25:continue
            if suggested[i]and table(plain[i],b[suggested[i][0]]):record['neighbor']=suggested[i][0]
            if y.count(x[i])>1 or x.count(x[i])>1:record['state']='duplicate'
            elif x[i]not in y:record['state']='changed'
            else:
                target=y.index(x[i])
                if not np.array_equal(blank,render(b[target])):record['state']='different'
                else:record.update(state='confirmed',owner=target)
            del ink,blank
    plain.close();b.close();hidden.close()
    return outcomes,fail
def score(old,plain,dest,ink):
    if old.shape!=plain.shape or ink.shape!=old.shape or dest.shape!=old.shape:return dict(condition='size')
    src=mask(old,plain)
    estimate=mask(ink,dest)
    hits=f1(src,estimate)
    change=int(np.absolute((old.astype('i2')-plain)-(ink.astype('i2')-dest)).sum())
    scale=int(changed(old,plain).sum())
    return dict(condition='ok',coverage=hits,delta=round(change/max(scale,1),6),shape=min(hits[3:5])>=.94,
        faithful=min(hits[3:5])>=.94 and change/max(scale,1)<=.14)
def projections(a,i,b,j):
    """Create two one-page oracle controls, never written to disk or executed."""
    with fitz.open(stream=a.tobytes(no_new_id=True),filetype='pdf')as pp:
        refs=pp[i].get_contents();detach(pp,i,[refs[0],refs[-1]],False)
        art=fitz.open()
        art.insert_pdf(b,from_page=j,to_page=j,annots=False,links=False,widgets=False)
        art[0].show_pdf_page(art[0].rect,pp,i,overlay=True)
    raster=fitz.open()
    raster.insert_pdf(b,from_page=j,to_page=j,annots=False,links=False,widgets=False)
    mark,base=render(a[i]),render(b[j])
    idx=mask(mark,base)
    # One bit of visibility per pixel, store RGB only for changed pixels.
    buf=np.zeros((*idx.shape,4),dtype='u1')
    buf[idx,:3]=mark[idx];buf[idx,3]=255
    pix=fitz.Pixmap(fitz.csRGB,buf.shape[1],buf.shape[0],buf.tobytes(),True)
    raster[0].insert_image(raster[0].rect,pixmap=pix,overlay=True,keep_proportion=False)
    del buf,pix,idx,mark,base
    result={}
    for name,doc in [('whole_vector',art),('pixel_mask',raster)]:
        result[name]={}
        with fitz.open(stream=doc.tobytes(no_new_id=True),filetype='pdf')as opened:
            for scale in [2,3]:
                before=render(a[i],False,scale)
                blank=render(b[j],False,scale)
                result[name][str(scale)]=score(before,blank,blank,render(opened[0],False,scale))
        doc.close()
    return result
def residual(a,clean,i,b,j):
    src,plain,target=render(a[i]),render(clean[i]),render(b[j])
    if not src.shape==plain.shape==target.shape:return
    wanted=mask(src,plain);naive=mask(src,target)
    return dict(f1=f1(wanted,naive),contamination=int((~wanted&naive).sum()),printed=int(mask(plain,target).sum()))
def measure(a,b,targets):
    base,report=fixtures(a,b)
    pack=dict(cases=[],errors=report,others={},written={},integrity={})
    files={}
    for name,m in targets.items():
        data=read(m)
        assert not data.get('net')and data['inputs']==[signature(a),signature(b)]
        opened=m.with_suffix('.pdf')
        if data.get('output'):
            assert signature(opened)==data['output']
            files[name]=fitz.open(opened)
            with fitz.open(b)as q:pack['integrity'][name]=bool(preserved(q,files[name],{}))
        rows={r['old']-1:r['page']-1 for r in data.get('rows',[])}if name in files else{}
        assert len(rows)==(len(data['rows'])if name in files else 0)
        if rows:
            doc=files[name]
            stamps=[idx for idx in range(len(doc))for _,t,_ in doc.page_annot_xrefs(idx)if t==fitz.PDF_ANNOT_STAMP]
            assert sorted(rows.values())==sorted(stamps)
        pack['others'][name]=len(set(rows)-set(base));pack['written'][name]=rows
    if base:
        with fitz.open(a)as old,fitz.open(a)as draft,fitz.open(b)as dest:
            for i in base:detach(draft,i,draft[i].get_contents()[1:-1])
            with fitz.open(stream=draft.tobytes(no_new_id=True),filetype='pdf')as clean:
                for i,item in base.items():
                    dests=item['claims']={k:rows.get(i)for k,rows in pack['written'].items()}
                    j=item['owner']
                    if j is not None:
                        try:item['tests']=projections(old,i,dest,j)
                        except (ValueError,RuntimeError)as e:
                            item['tests']={};item['probeError']=type(e).__name__
                        for k,x in dests.items():
                            if x!=j:continue
                            proof=item['tests'][k]={}
                            for scale in [2,3]:
                                q=render(dest[j],False,scale)
                                proof[str(scale)]=score(render(old[i],False,scale),q,q,render(files[k][j],True,scale))
                    elif item['neighbor']is not None and item['state']not in ('empty','duplicate'):
                        item['residual']=residual(old,clean,i,dest,item['neighbor'])
                    pack['cases'].append(item)
                    fitz.TOOLS.store_shrink(85)
    for doc in files.values():doc.close()
    pack['written']={k:len(v)for k,v in pack['written'].items()}
    return pack
