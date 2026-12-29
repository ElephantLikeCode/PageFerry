"""Read back and render the output of every image-only PDF test.
The expected units are the original independent marks. Match IDs by
their fixed annotation contents. Count unidentifiable extras separately.
"""
from scan_engine import *
import csv
from collections import defaultdict,Counter
import numpy as np
def rows(doc):
    out=defaultdict(list)
    for page in doc:
        seen=list(page.annots())
        if not seen:continue
        def pix(flag):
            p=page.get_pixmap(annots=flag,alpha=False)
            return np.frombuffer(p.samples,dtype='uint8').reshape(p.height,p.width,p.n)
        a=pix(False);b=pix(True)
        change=np.any(np.abs(a.astype(np.int16)-b)>8,axis=2)
        for m in seen:
            name=m.info.get('content','').strip()
            ids=set(re.findall(r'case-[0-9]{4}',name))
            key=next(iter(ids))if len(ids)==1 else None
            y=m.vertices or[]
            pts=[float(t)for p in y for t in p]if m.type[1]=='Highlight'else[]
            mark=m.rect.irect
            x0,y0,x1,y1=mark
            paint=np.count_nonzero(change[max(0,y0):max(0,y1),max(0,x0):max(0,x1)])>=8
            out[key].append(dict(page=page.number,points=pts,kind=m.type[1],tone=bool(paint),author=m.info.get('title')=='Folio Desk',body=name==key))
    return out
def close(a,b):
    return bool(a)and len(a)==len(b)and all(abs(x-y)<=.1 for x,y in zip(a,b))
def classify(label,d,truth):
    folder=DATA/'outputs'/label/d.name
    run=read(folder/'run.json')
    state=read(d/'lock.json')
    assert run['input_sha256']==state['input_sha256']
    if label in apps and run['ok']:assert run['qa']==apps[label][1]
    for k,v in run['out'].items():assert sha(folder/k)==v
    retained=folder/'raw.pdf'
    blank=0;written=retained.exists()
    tags=defaultdict(list)
    if written:
        assert sha(retained)==run['out']['raw.pdf']
        with fitz.open(retained)as f,fitz.open(d/'new.pdf')as ref:
            assert len(f)==len(ref)
            tags=rows(f)
            for a,b in zip(f,ref):
                if a.rect!=b.rect or a.get_pixmap(annots=False).samples!=b.get_pixmap(annots=False).samples:blank+=1
    extras=sum(max(0,len(v)-int(k in truth))for k,v in tags.items())
    facts=dict(ok=run['ok'],written=written,secs=run['sec'],changedBase=blank,extras=extras,unidentified=sum(len(v)for k,v in tags.items()if k not in truth),
                record=sha(folder/'run.json'),error=run.get('error',''))
    raw=[]
    for key,answer in truth.items():
        target=answer['page'];valid=target is not None
        original=answer['coords']if 'coords'in answer else answer['rect']
        matches=tags.get(key,[])
        hit=matches[0]if len(matches)==1 else {}
        if not matches:outcome='abstain'if run['ok']else'failed'
        elif not valid:outcome='unsafe'
        elif len(matches)>1:outcome='multiple'
        elif hit['kind']!='Highlight':outcome='type'
        elif hit['page']!=target:outcome='page'
        elif not close(hit['points'],original):outcome='range'
        else:outcome='exact'
        placed=int(len(matches)>0)
        raw.append(dict(split=state['split'],method=label,id=d.name+'/'+key,status=answer['status'],eligible=int(valid),outcome=outcome,
          target=target+1 if valid else'',destination=hit.get('page',-1)+1 if hit else'',placed=placed,exact=int(outcome=='exact'),
          mismatch=int(valid and placed and outcome!='exact'),unsafe=int(not valid and placed),copies=len(matches),
          author=int(hit.get('author',0)),body=int(hit.get('body',0)),paint=int(hit.get('tone',0)),sameplace=int(bool(hit)and close(hit['points'],original))))
    return raw,facts
def audit(partial=False):
    index=seal()
    table={};sets=[];files={}
    for g in groups:
        stats={};files[g]={}
        items=list(available(g))
        for d,p,_ in items:
            with fitz.open(p[0])as old:
                baseline=rows(old);truth=read(d/'truth.json')
                assert set(baseline)==set(truth)
                for key,lst in baseline.items():
                    v=truth[key]
                    assert len(lst)==1 and lst[0]['page']==v['src']and close(lst[0]['points'],v['rect'])
                    assert lst[0]['tone']and lst[0]['author']and lst[0]['body']
        for label in methods:
            if partial and not all((DATA/'outputs'/label/d.name/'run.json').exists()for d,p,_ in items):continue
            group=[]
            amounts=files[g][label]={}
            for d,p,_ in items:
                data,rec=classify(label,d,read(d/'truth.json'))
                assert len(data)==index[d.name]['n']
                group.extend(data)
                amounts[d.name]=rec
            n=sum(v['eligible']for v in group)
            exact=sum(v['exact']for v in group)
            mismatch=sum(v['mismatch']for v in group)
            ct=Counter(v['outcome']for v in group)
            detail={k:[len(part),sum(v['placed']for v in part)]for k in ['positive','removed','repeat','concealed']if(part:=[v for v in group if v['status']==k])}
            valid=[v for v in group if v['exact']]
            entry=dict(total=len(group),positive=n,exact=exact,wrong=mismatch,held=n-exact-mismatch,failed=ct['failed'],unsafe=ct['unsafe'],
               eligibleFiles=len(items),failedFiles=sum(not f['ok']for f in amounts.values()),export=sum(f['written']for f in amounts.values()),
               extra=sum(f['extras']for f in amounts.values()),unknown=sum(f['unidentified']for f in amounts.values()),
               changedBase=sum(f['changedBase']for f in amounts.values()),full=sum(x['body']and x['author']and x['paint']for x in valid),
               paint=sum(x['paint']for x in valid),author=sum(x['author']for x in valid),text=sum(x['body']for x in valid),byKind=detail,outcomes=dict(ct))
            assert exact+mismatch+entry['unsafe']==sum(v['placed']for v in group)
            stats[label]=entry;sets.extend(group)
            print(g,label,n,exact,mismatch,entry['unsafe'],entry['full'],entry['failedFiles'],entry['unknown'],flush=True)
        table[g]=stats
    p=DATA/('preview'if partial else'ledger');p.mkdir(exist_ok=True)
    if not sets:return
    with (p/'results.csv').open('w',encoding='utf8',newline='')as f:
        writer=csv.DictWriter(f,sets[0].keys(),lineterminator='\n')
        writer.writeheader();writer.writerows(sets)
    save(p/'tables.json',table);save(p/'runs.json',files)
    save(p/'verified.json',dict(plan=sha(DATA/'before.json'),n=len(sets),complete=not partial,rows=sha(p/'results.csv'),tables=sha(p/'tables.json'),runs=sha(p/'runs.json')))
if __name__=='__main__':audit('--partial'in sys.argv)
