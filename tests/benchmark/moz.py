"""Diverse input fixture audit: compare existing marks on actual Mozilla
PDF.js files, first on a clean same-order replica, then with a front sheet
and a different order. It tests native geometry, not text alignment quality.
Preserves original contents. Does not relabel or embed an answer ID."""
from run import *
from gold import dump,order
from mozilla_input import folder,files as mozlist
from collections import defaultdict
import random,math
def control(key,seq,book):
    path=DATA/'pairs'/key
    path.mkdir(exist_ok=True,parents=True)
    dest=fitz.open()
    with fitz.open(stream=book,filetype='pdf')as old:
        for i,j in enumerate(seq):
            if j<0:
                dest.new_page(width=540,height=720).insert_text((40,60),'Cover / no annotations')
            else:
                dest.insert_pdf(old,from_page=j,to_page=j,annots=False,links=False,widgets=False,final=i==len(seq)-1)
        count=Counter(a.type[1]for p in old for a in p.annots())
        marks=sum(count.values())
    (path/'old.pdf').write_bytes(book)
    (path/'new.pdf').write_bytes(dest.tobytes(garbage=3,deflate=True,no_new_id=True))
    with fitz.open(path/'new.pdf')as target:
        assert not any(list(p.annots())for p in target)
    dump(path/'lookup.json',seq)
    info=dict(group='mozilla',edition='mozilla',split='geometry',n=marks,personal=False,
        strata=dict(count),input_sha256=[sha(path/n)for n in ('old.pdf','new.pdf')])
    dump(path/'lock.json',info)
    print(key,len(dest),marks)
def build():
    records=read(folder/'index.json')
    all_=fitz.open()
    for name,md in mozlist:
        p=folder/name
        if p.exists():
            assert sha(p)==records[name]['sha256']
            with fitz.open(p)as src:all_.insert_pdf(src,links=False,widgets=False)
    expected=sum((Counter(v["marks"])for v in records.values()),Counter())
    actual=Counter(a.type[1]for page in all_ for a in page.annots())
    print(len(records),expected,actual)
    assert expected==actual
    raw=all_.tobytes(garbage=3,deflate=True,no_new_id=True)
    n=len(all_)
    control('mzSame',list(range(n)),raw)
    control('mzInsert',[-1]+list(range(n)),raw)
    order_=list(range(n));random.Random(20261227).shuffle(order_)
    control('mzMoved',[-1]+order_,raw)
def replay(tool,d,fs,meta):
    folder_=DATA/'outputs'/tool/d.name
    folder_.mkdir(parents=True,exist_ok=True)
    t0=time.monotonic()
    if tool=='cloner_guided':
        seq=read(d/'lookup.json')
        order_=','.join(f'{j+1}-{j+1}->{i+1}-{i+1}'for i,j in sorted(enumerate(seq),key=lambda x:x[1])if j>=0)
        dest=folder_/'raw.pdf'
        args=['-c','from pdf_cloner.cli import main; main()','transfer',*fs,'--ranges',order_,'--categories','annotations','--merge','annotations=replace','-o',dest]
        proc=subprocess.run([sys.executable,*args],cwd=folder_,env=environment(),timeout=300,capture_output=True)
        (folder_/'run.log').write_bytes(proc.stdout+b'\n'+proc.stderr)
        ok=proc.returncode==0 and dest.exists()
        if not ok:print(proc.stderr[-260:])
    else:raise ValueError(tool)
    assert meta==[sha(f)for f in fs]
    save(folder_/'run.json',dict(tool=tool,ok=ok,sec=time.monotonic()-t0,input_sha256=meta))
    print(d.name,tool,ok,flush=True)
def inkcoords(a):
    return [v for pen in a.vertices for pt in pen for v in pt]
def measure(a):
    kind=a.type[1]
    try:
        if kind=='Ink':vals=inkcoords(a)
        elif kind in ('Highlight','Underline','StrikeOut','Squiggly','Polygon','PolyLine','Line'):vals=[v for pt in a.vertices for v in pt]
        else:vals=list(a.rect)
    except Exception:vals=list(a.rect)
    return (kind,vals,a.info.get('content')or'')
def evaluate(d,t):
    seq=read(d/'lookup.json')
    folder_=DATA/'outputs'/t/d.name
    if not (folder_/'run.json').exists():return None
    meta=read(folder_/'run.json')
    record=dict(pair=d.name,tool=t,ok=meta['ok'],sec=meta['sec'],rows=[])
    with fitz.open(d/'old.pdf')as src:
        marks=[(seq.index(pg.number),measure(a)) for pg in src for a in pg.annots()]
    got=[]
    if (folder_/'raw.pdf').exists():
        with fitz.open(folder_/'raw.pdf')as doc,fitz.open(d/'new.pdf')as blank:
            got=[(pg.number,measure(a))for pg in doc for a in pg.annots()]
            record['written']=True
            record['changed_text']=sum(p.get_text()!=q.get_text()for p,q in zip(doc,blank))
            import numpy as np
            def surface_diff(p,q):
                a=p.get_pixmap(matrix=fitz.Matrix(.8,.8),annots=False)
                b=q.get_pixmap(matrix=fitz.Matrix(.8,.8),annots=False)
                if (a.width,a.height)!=(b.width,b.height):return 256
                return int(np.max(np.abs(np.frombuffer(a.samples,dtype=np.uint8).astype(np.int16)-np.frombuffer(b.samples,dtype=np.uint8).astype(np.int16))))
            diffs=[surface_diff(p,q)for p,q in zip(doc,blank)]
            record['any_change']=sum(x>0 for x in diffs)
            record['changed_surface']=sum(x>8 for x in diffs)
            record['max_delta']=max(diffs,default=0)
            record['same_pdf']=len(doc)==len(blank)and record['changed_text']==0
    counts=Counter()
    for idx,(page,(kind,pts,note))in enumerate(marks):
        ix=next((i for i,(j,(z,pos,msg))in enumerate(got) if page==j and z==kind and len(pos)==len(pts)
                and all(abs(x-y)<.08 for x,y in zip(pts,pos)) and note==msg),None)
        match=ix is not None
        if match:del got[ix];counts[kind]+=1
        record['rows'].append(dict(id=idx,kind=kind,match=match))
    record['extra']=dict(Counter(u[1][0]for u in got))
    print(d.name,t,meta['ok'],sum(counts.values()),len(got),counts['Ink'],counts['Highlight'],flush=True)
    return record
if __name__=='__main__':
    if sys.argv[1]=='build':build()
    if sys.argv[1]=='guided':
        for d,fs,meta in available('geometry'):replay('cloner_guided',d,fs,meta)
    if sys.argv[1]=='score':
        results=[]
        for d,fs,meta in available('geometry'):
            for tool in sys.argv[2:]:
                z=evaluate(d,tool)
                if z:results.append(z)
        save(DATA/'geometric.json',results)
