"""PDFium and pypdf readback on all modes of the annual study. Reuse
the registered target rectangles. Report both bounding-box conventions and
the original strict classifications. Includes unused, duplicate, shifted,
out-of-page and unscorable records; never changes primary outcomes.
"""
from annual_ref import *
from grade import outputs
def reopen(raw,book,sizes,d):
    if not raw.exists():return {},{}
    return annotations(raw,sizes)
def classed(p,b,size,grid,v,want):
    if v['page']is None:return 'placed_unknown'
    if p<0:return 'invalid'
    if v['page']!=p:return 'page'
    if b is None:return 'extent'
    pts=select(grid,p,b)
    if pts==want:return 'exact'
    if not pts:return 'blank'
    u=set(pts);v=set(want)
    return ('disjoint'if not u&v else'partial'if u<v else'extra'if u>v else'shift')
def position(tool,t,sizes):
    if not t:return []
    if tool.startswith('pf'):
        p=t['page']-1;b=t['rect']if not t['to'].get('tail')else None
    elif tool in ('margin','margin11','zotero'):
        p=t['pageIndex'];h=sizes[p][1]
        b=[(x,h-Y,X,h-y)for x,y,X,Y in t['rects']]if not t.get('nextPageRects')else None
    else:
        p=t['page_index'];b=[unit for line in t['quads']for unit in quad(line)]
    return [(p,b,None)]
def unpack(q,book,sizes,loc,label):
    d=base/'outputs'/label/book
    keys=[book+'/'+k for k in q]
    if label=='selector':
        val=base/'selector'/(book+'.json');assert sha(val)==loc['source']
        for t in read(val)['items']:
            hit=[];z=t.get('result')
            if z and t.get('quad'):
                p=z['index'];hit=[(p,quad(t['quad'],sizes[p][1]),None)]
            yield t['method'],t['id'],hit,'failed'if t['dropped']=='error'else'no_geometry'if z and not hit else''
        return
    assert sha(d/'run.json')==loc['source']
    job=read(d/'run.json')
    assert loc['ok']==job['ok']
    assert all(sha(d/f)==h for f,h in job['out'].items())
    if not job['ok']:
        for m in outputs(label):
            for k in q:yield m,k,[],'failed'
        return
    raw,added=reopen(d/'raw.pdf',book,sizes,d);alt0,more=reopen(d/'suggested.pdf',book,sizes,d)
    if added or more:print('unmapped',book,label,added,more)
    assert set(raw)<=set(q)and set(alt0)<=set(q)
    flags={};positions={}
    if label=='gamma':flags={key(t["note"]):t['status']for t in read(d/'flags.json')}
    if label in ('margin','margin11','pdfanno','zotero') or label.startswith('pf'):
        arr=read(d/'positions.json')
        for z in (arr['results']if label=='pdfanno'else arr):
            k=key(z['old_anchor'].get('note')or'')if label=='pdfanno'else z['note']if label.startswith('pf')else z['key']
            positions[k]=z
    for k in q:
        hit=raw.get(k,[]);other=alt0.get(k,[]);top=positions.get(k,{})
        if label.startswith('pf'):
            yield label,k,hit,''
            opts=top.get('opts',[])
            yield label+'_top',k,position(label,opts[0]if opts else None,sizes),''
            yield label+'_all',k,other,''
        elif label=='gamma':
            yield label,k,hit,''
            yield label+'_plain',k,hit if flags.get(k)=='plain'else[],''
            yield label+'_all',k,other,''
        elif label=='maforn':
            yield label,k,hit,''
            yield label+'_plain',k,[]if any(h[2].startswith('[FUZZY')for h in hit)else hit,''
        elif label=='pdfanno':
            guess=position(label,top.get('new_anchor'),sizes)
            yield label,k,guess,''
            yield label+'_plain',k,[]if top.get('review_required',True)else guess,''
        elif label in ('margin','margin11','zotero'):
            yield label,k,position(label,top.get('recommended'),sizes),''
            opts=top.get('positions',[])
            yield label+'_top',k,position(label,opts[0]if opts else None,sizes),''
        else:yield label,k,hit,''
def recheck():
    plan,src=bind()
    setup=read(folder/'index.json')
    assert setup['plan']==plan
    log=base/'public/ledger.json';ledger=read(log)
    data=log.with_name('positions.csv')
    assert sha(data)==ledger['data'] and ledger['study']==study
    primary={}
    with data.open('r',encoding='utf8',newline='')as stream:
        for z in csv.DictReader(stream):
            k=z['id'],z['method'];assert k not in primary
            primary[k]=z
    batch=pin(folder/'review.json',dict(study=study,program=sha(Path(__file__)),ref=sha(folder/'index.json'),ledger=sha(log)))
    allrows=[];counts=collections.Counter()
    for book in cfg['books']:
        fn=folder/(book+'-results.json')
        q=check(book)
        if not fn.exists():
            d=base/'pairs'/book;ref=setup['books'][book]['new']
            assert sha(out(book))==ref['cache']
            sizes=ref['sizes'];g=index(out(book).read_bytes())
            target={};cache={}
            with fitz.open(d/'new.pdf')as reader:
                for k,t in q.items():
                    p=t['page']
                    if p is None:target[k]=[None,None];continue
                    if p not in cache:cache[p]=lines(reader[p])
                    b=[tuple(r)for r in boxes(cache[p],t['after'])]
                    target[k]=[select(grid,p,b) for grid in g]
                    assert [len(v)for v in target[k]]==[v['n']for v in ref['records'][k]]
            rows=[]
            for m in cfg['methods']+['selector']:
                for mode,k,hits,special in unpack(q,book,sizes,ledger['checks'][book+'/'+m],m):
                    id=book+'/'+k;main=primary[(id,mode)]
                    if special:results=[special]*2
                    elif not hits:results=['defer']*2
                    elif len(hits)>1:results=['duplicate']*2
                    else:
                        p,b,word=hits[0];results=[]
                        if word is not None:assert int(word==k)==int(main['body'])
                        for j in range(2):
                            results.append(classed(p,b,sizes,g[j],q[k],target[k][j]))
                    if main['result']in ('failed','defer','duplicate','placed_unknown','page','invalid'):
                        assert results==[main['result']]*2,(id,mode,results,main['result'])
                    rows.append(dict(id=id,method=mode,primary=main['result'],ink=results[0],advance=results[1]))
            pin(fn,dict(batch=batch,records=rows))
        pack=read(fn);assert pack['batch']==batch
        allrows.extend(pack['records'])
        print(book,len(pack['records']),sum(z['primary']!=z['ink']for z in pack['records']),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(95)
    assert len(allrows)==ledger['rows']==len(primary) and {(v['id'],v['method'])for v in allrows}==set(primary)
    text=io.StringIO(newline='')
    writer=csv.DictWriter(text,['id','method','primary','ink','advance'],lineterminator='\n');writer.writeheader();writer.writerows(allrows)
    digest=pin(folder/'reader.csv',text.getvalue().encode())
    for v in allrows:
        for key in ('ink','advance'):
            if v['primary']!=v[key]:counts[key]+=1
            if (v['primary']=='exact')!=(v[key]=='exact'):counts[key+'Exact']+=1
    print('reader',pin(folder/'audit.json',dict(batch=batch,changed=counts,data=digest,rows=len(allrows))),dict(counts))
if __name__=='__main__':recheck()
