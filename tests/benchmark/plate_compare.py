"""Offline independent audit of a candidate for *visible* overlays on published
papers. No renderers or matching routines from the migration application.
Ordinary annotations are a separate experiment.
"""
from posted import *
import sys,logging,unicodedata
import numpy as np
from pypdf.generic import ContentStream
logging.getLogger('pypdf').setLevel(logging.CRITICAL)
def art(pg):
    b=pg.parent
    refs=pg.get_contents()
    if not refs:return
    if len(refs)>600 or any(not b.xref_is_stream(ref) for ref in refs):
        raise ValueError('stream')
    # Independent operator parser. A trailing paint sequence is a
    # structural proxy, not evidence that the author wrote with a pen.
    def source(ids):return b'\n'.join(b.xref_stream(n)for n in ids)
    if len(refs)>1:
        i=len(refs)
        while i>1:
            raw=b.xref_stream(refs[i-1])
            if not re.search(rb'/FXX\d+\s+Do\b',raw)or len(raw)>4096:break
            i-=1
        if i<len(refs):return 'image',len(refs)-i,source(refs[:i]),source(refs[i:])
        return
    raw=source(refs)
    if len(raw)>8_000_000 or b' cs'not in raw:return
    # Preserve original numeric tokens in the page's text and diagrams.
    spans=list(re.finditer(rb'(?<!\S)q\s+0\s+0\s+[\d.]+\s+[\d.]+\s+re\s+W\s+n\s+/Cs\d+\s+cs\b',raw))
    end=len(raw);count=0
    for m in reversed(spans[-500:]):
        chunk=raw[m.start():end]
        if len(chunk)>2800000 or not re.search(rb'\bf\s+Q\s*$',chunk):break
        cs=ContentStream(None,None);cs.set_data(chunk)
        ops=[t for args,t in cs.operations]
        if ops[:6]!=[b'q',b're',b'W',b'n',b'cs',b'sc']or b'c'not in ops or ops[-2:]!=[b'f',b'Q']:break
        if ops.count(b'q')!=1 or ops.count(b'Q')!=1:break
        if any(t in [b'BT',b'Tj',b'TJ',b'Do',b'INLINE IMAGE',b'sh']for t in ops):break
        count+=1;end=m.start()
    if count:return 'vector',count,raw[:end],raw[end:]
def shape(p):
    text=''.join(''.join(c for c in unicodedata.normalize('NFKC',w[4])if c.isalnum())for w in p.get_text('words',sort=True))
    if len(text)>90000:raise ValueError('oversized')
    return text
def owners(s,t):
    def keys(s):
        w={}
        for i in range(len(s)-8):w[s[i:i+9]]=1
        return w.keys()
    a=[keys(v)for v in s];b=[keys(v)for v in t]
    x=[[]for _ in a];y=[[]for _ in b]
    for i,left in enumerate(a):
        if len(left)<60:continue
        for j,right in enumerate(b):
            l=max(len(left),len(right))
            if min(len(left),len(right))<l*.67:continue
            score=len(left&right)/max(l,1)
            if score>=.67:x[i].append((score,j));y[j].append(i)
    for i,m in enumerate(x):
        if len(m)!=1:yield None;continue
        score,j=m[0]
        yield (j,score)if len(y[j])==1 else None
def translation(p,q):
    def points(p):
        runs=p.get_text('words',sort=True)
        out={}
        for z in range(1,len(runs)-1):
            key=tuple(v[4]for v in runs[z-1:z+2]);w=runs[z]
            out[key]=(w[0],w[3]) if key not in out else None
        return out
    left,right=points(p),points(q)
    vals=[(right[k][0]-l[0],right[k][1]-l[1])for k,l in left.items()if l and right.get(k)]
    if len(vals)<16:return None
    d=np.array(vals);dx,dy=np.median(d,axis=0)
    if max(abs(dx),abs(dy))>3.0:return None
    dx=0. if abs(dx)<.004 else float(dx)
    dy=0. if abs(dy)<.004 else float(dy)
    return dx,dy,round(float((np.max(abs(d-[dx,dy]),axis=1)<.35).mean()),6)
def table(p,q):
    return (not p.rotation and not q.rotation and abs(p.rect.width-q.rect.width)<1.001 and
     abs(p.rect.height-q.rect.height)<1.001 and p.rect.width*p.rect.height<950000 and q.rect.width*q.rect.height<950000)
def assign(doc,idx,data):
    n=doc.get_new_xref()
    doc.update_object(n,'<< >>');doc.update_stream(n,data)
    doc.xref_set_key(doc[idx].xref,'Contents',str(n)+' 0 R')
def render(p,notes=False,scale=2):
    pix=p.get_pixmap(matrix=fitz.Matrix(scale,scale),colorspace=fitz.csRGB,alpha=False,annots=notes)
    return np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width,3)
def mask(a,b):
    return (np.maximum(a,b)-np.minimum(a,b)).max(axis=-1)>=12
def f1(a,b):
    # One pixel tolerance is 0.5 pt at 144 dpi. Report strict IoU as well.
    def expand(a):
        tmp=a.copy()
        tmp[1:]|=a[:-1];tmp[:-1]|=a[1:]
        out=tmp.copy();out[:,1:]|=tmp[:,:-1];out[:,:-1]|=tmp[:,1:]
        return out
    n=int(a.sum());m=int(b.sum());shared=int((a&b).sum())
    r=int((expand(b)&a).sum())/max(n,1);p=int((expand(a)&b).sum())/max(m,1)
    return [n,m,round(shared/max(n+m-shared,1),6),round(r,6),round(p,6),round(2*p*r/max(p+r,1.e-9),6)]
def changed(a,b):
    return np.abs(a.astype(np.int16)-b)
def compare(old,plain,new,after):
    if old.shape!=plain.shape:return dict(status='size')
    if old.shape!=new.shape:
        if any(abs(i-j)>3 for i,j in zip(old.shape,new.shape)):return dict(status='size')
        # Project the common, uncropped paper. Up to 3 pixels of
        # different trim allowed. The registration uses the upper left.
        ny=min(old.shape[0],new.shape[0]);nx=min(old.shape[1],new.shape[1])
        old,plain,new=[v[:ny,:nx]for v in [old,plain,new]]
        if after is not None:after=after[:ny,:nx]
    src=mask(old,plain)
    n=int(src.sum())
    if n<25:return dict(status='invisible',active=n)
    base=changed(new,plain)
    reference=mask(old,new)
    result=dict(status='measured',mae=round(float(base.mean()),6),bad=round(float((base.max(axis=-1)>32).mean()),7),
            local=round(float(base[src].mean()),6),diff=f1(src,reference))
    if after is not None:
        got=mask(after,new)
        result['render']=f1(src,got)
        result['color']=round(float(changed(old,after)[src].mean()),6)
        # Count discrepancies under the drawing after subtracting
        # the background disagreement channel by channel.
        x=old.astype(np.int16)-plain;y=after.astype(np.int16)-new
        result['delta']=round(float(abs(x-y).sum())/max(int(abs(x).sum()),1),6)
        active=src|got
        result['inside']=round(float(abs(x-y)[active].sum())/max(int(abs(x)[active].sum()),1),6)
        result['average']=round(float(abs(x-y)[active].mean()),6)
    return result
def paths(k):
    f=dest/k
    for file in ['annotated','cited','current']:
        where=f/(file+'.json')
        if not where.exists():continue
        info=read(where)
        if not info.get('sha256')or 'parse'in info:continue
        path=f/(file+'.pdf')
        assert sha(path.read_bytes())==info['sha256']
        if file=='annotated':a=path
        elif 'a' in locals():return a,path
def preserved(q,o,entry):
    changed_pages=[];entry['hidden_peak']=0
    if len(q)!=len(o):return False
    for p,u in zip(q,o):
        if p.read_contents()!=u.read_contents() or p.rect!=u.rect or p.rotation!=u.rotation:return False
        prior=list(q.page_annot_xrefs(p.number))
        now=list(o.page_annot_xrefs(u.number))
        if prior!=[x for x in now if x[1]!=fitz.PDF_ANNOT_STAMP or x in prior]:return False
        # Test for unchanged raster and retained annotation dictionaries
        # on pages to which a new stamp was actually added.
        if len(prior)!=len(now):
            if not table(p,u):return False
            entry['hidden_peak']=max(entry['hidden_peak'],int(changed(render(p),render(u)).max()))
            changed_pages.append((p.number,prior))
            for ref,typ,_ in prior:
                if q.xref_object(ref)!=o.xref_object(ref):return False
    # Pages with a blend mode can use a transparency buffer even when
    # annotation drawing is disabled. Compare the actual restored copy
    # after removal and reopening with a new display list.
    with fitz.open(stream=o.tobytes(no_new_id=True),filetype='pdf')as clone:
        for i,prior in changed_pages:
            value=('['+' '.join('%d 0 R'%n for n,_,_ in prior)+']') if prior else 'null'
            clone.xref_set_key(clone[i].xref,'Annots',value)
        with fitz.open(stream=clone.tobytes(no_new_id=True),filetype='pdf')as restored:
            for i,prior in changed_pages:
                if not np.array_equal(render(q[i]),render(restored[i])):return False
    return True
def assess(k,group):
    sources=paths(k)
    if not sources:return dict(id=k,availability='missing')
    x,y=sources
    observed=(base/group/(k+'.json'))
    obj=read(observed)if observed.is_file()else{}
    target=base/group/(k+'.pdf')
    a=fitz.open(x);b=fitz.open(y)
    result=dict(id=k,availability='ok',source=len(a),target=len(b),raw=read(x.with_suffix('.json'))['marks'],
                claimed=len(obj.get('rows',[])),error=str(obj.get('err')or'')[:60],check=observed.exists(),returned=target.is_file())
    claims={item['old']-1:item['page']-1 for item in obj.get('rows',[])}
    out=fitz.open(target)if target.is_file()else None
    if out:
        extra=[p.number for p in out for n,kind,_ in out.page_annot_xrefs(p.number)if kind==fitz.PDF_ANNOT_STAMP and n not in {x[0]for x in b.page_annot_xrefs(p.number)}]
        result.update(original=preserved(b,out,result),stamps=sorted(extra)==sorted(claims.values()))
    texts=[shape(p)for p in a];clean=[shape(p)for p in b]
    if sum(map(len,texts+clean))>3500000:raise ValueError("volume")
    owners0=list(owners(texts,clean));rows=[]
    if result['raw']:
        result['items']=[];a.close();b.close();return result
    for i,pair in enumerate(owners0):
        try:piece=art(a[i])
        except Exception:rows.append(dict(i=i,claim=claims.get(i),status='parser'));continue
        if not piece:
            if i in claims:rows.append(dict(i=i,claim=claims[i],status='other'))
            continue
        kind,n,without,draw=piece
        rec=dict(i=i,kind=kind,groups=n,claim=claims.get(i),status='owner');rows.append(rec)
        if not pair:continue
        j,score=pair;p=a[i];q=b[j]
        rec.update(j=j,same=texts[i]==clean[j],sim=round(score,5),status='layout')
        if not table(p,q):continue
        pos=translation(p,q)
        if not pos:continue
        dx,dy,share=pos
        rec.update(translation=list(pos),status='shift')
        if share<.9:continue
        u=q.rect.height-p.rect.height-dy
        prefix=('q 1 0 0 1 %.8f %.8f cm\n'%(dx,u)).encode()
        suffix=b'\nQ\n'
        raw=p.read_contents()
        assign(a,i,prefix+raw+suffix);old=render(a[i])
        assign(a,i,prefix+without+suffix);plain=render(a[i])
        new=render(q)
        after=render(out[j],True)if out and claims.get(i)==j else None
        rec.update(compare(old,plain,new,after))
        del old,plain,new,after
    result['items']=rows
    a.close();b.close()
    if out:out.close()
    return result
def verdict(rec):
    if rec.get('status')!='measured':return False
    return rec['same']and rec['translation'][2]>=.98 and rec['mae']<=.65 and rec['bad']<=.005 and rec['local']<=3.0
def accepted(v):
    return bool(verdict(v)and 'render'in v and v['render'][3]>=.94 and v['render'][4]>=.94 and v['delta']<=.14)
def position(rec):
    return rec.get('status')=='measured'and 'render'in rec and rec['render'][3]>=.94 and rec['render'][4]>=.94
