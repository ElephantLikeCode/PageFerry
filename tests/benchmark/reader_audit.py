"""Read immutable reader labels. This step does not read any predictions."""
from reader_sample import *
from collections import defaultdict
import gc
def coords(t):
    return [[i,j]for i,(_,l)in enumerate(t)for j,b in enumerate(l)]
def variants(text,pts):
    return {compact(at(text,pts)),compact(at(text,[p for p in pts if not (p[1]+1==len(text[p[0]][1])and text[p[0]][1][p[1]][0]=='-')]))}
def soft(line,points):
    # Optional removal only for a hyphen at an actual PDF line end.
    return ''.join(re.escape(compact(line[l][1][c][0]))+("?"if c==len(line[l][1])-1 and compact(line[l][1][c][0])=="-"else "")for l,c in points)
def stage():
    labels=read(here/'reader_labels.json')
    docs=lock();obj=list(sample(docs));assert len(labels)==len(obj)==166
    records=defaultdict(dict);counts=Counter();flags=Counter()
    for name in docs:
        root=pairs/name
        with fitz.open(root/'old.pdf')as a,fitz.open(root/'new.pdf')as b:
            for i,d,key,ref in obj:
                if name!=d.name:continue
                decision=labels[str(i)]
                kind=decision['kind']
                assert kind in ('open','same','revised','removed')
                before=ref['before'];orig=lines(a[ref['source']])
                index=coords(orig);l=index.index(before[0]);r=index.index(before[-1])+1
                diff=[p for p in index[l:r]if p not in before]
                if diff and kind in ('same','revised','removed')and not re.fullmatch(r'\d{1,5}',at(orig,diff)):
                    flags["gap"]+=1;print(i,'gap',len(diff),flush=True)
                row=dict(**ref)
                row['kind']='audit_'+kind
                row['manual']=True
                if kind in ('same','revised'):
                    p,L,R=decision['page'],decision['from'],decision['until']
                    dest=lines(b[p]);points=coords(dest)[L:R]
                    assert 0<=L<R and len(points)==R-L
                    spans=boxes(dest,points)
                    if not spans or points_in(dest,spans)!=points:
                        flags['geometry']+=1
                        print(i,'geometry',len(points),len(spans))
                    equal=bool(variants(orig,before)&variants(dest,points))
                    if not equal:
                        equal=bool(re.fullmatch(soft(dest,points),compact(at(orig,before)))or re.fullmatch(soft(orig,before),compact(at(dest,points))))
                    if (kind=='same')!=equal:
                        flags['lexical']+=1
                        print(i,'lexical',kind,len(before),len(points))
                    row.update(page=p,after=points,literal=equal,lines=[len(boxes(orig,before)),len(spans)])
                counts[kind]+=1
                records[name][key]=row
        gc.collect();fitz.TOOLS.store_shrink(90)
    print('adjudication',counts,'checks',flags,flush=True)
    if flags:raise ValueError('unresolved boundary')
    return records
def seal():
    obj=stage()
    path=paths("reader-audit.json")
    plan=dict(ledger=sha(paths('reader-sample.json')),labels=sha(here/'reader_labels.json'),software=sha(here/'reader_audit.py'),
           windows=sha(here/'reader_cues.py'),cases={k:len(v)for k,v in obj.items()},answer=digest(json.dumps(obj,sort_keys=True)))
    if path.exists():assert read(path)==plan
    else:dump(path,plan)
    print(sha(path))
    return obj
if __name__=='__main__':seal()
