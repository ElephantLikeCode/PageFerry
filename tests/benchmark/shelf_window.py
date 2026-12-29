"""Secondary audit of places that lack a unique outline or quotation.

Never load a matcher's prediction in the reference-making phase. Store
only a fingerprint over geometry. Do not alter the primary ledger.
"""
from pathlib import Path
from collections import Counter,defaultdict
from gold import DATA,join,boxes,points_in,lines,sha,read,dump,fitz
import csv,gc,sys,hashlib,json,subprocess
A=Path(__file__).resolve()
lab=DATA
assert lab.name=='shelf'
root=lab/'window-audit'
def keep(p,item):
    if p.is_file():assert read(p)==item
    else:dump(p,item)
def fingerprint(number,points):
    return 'p'+str(number+1)+'-'+hashlib.sha256(json.dumps(points).encode('utf8')).hexdigest()[:16]
def catalog(doc):
    # NFKC, remove whitespace only. No reordering, character substitutions
    # beyond the punctuation mapping in the original ledger, or fuzzy edits.
    pages=[]
    for pg in doc:
        text=lines(pg)
        (literal,_),ids=join(text)
        raw,offset=literal
        lookup={pt:i for i,pt in enumerate(ids)}
        pages.append((text,raw,offset,ids,lookup))
    return pages
def one(pages,w):
    hit=None
    for i,(_,raw,_,_,_)in enumerate(pages):
        k=raw.find(w)
        if k<0:continue
        if hit is not None or raw.find(w,k+1)>=0:return None
        hit=i,k
    return hit
def independent(entry,before,after):
    p=entry['source']
    _,raw,offset,ids,lookup=before[p]
    indices=[lookup[tuple(pt)]for pt in entry['before']]
    if not indices or indices!=list(range(indices[0],indices[-1]+1)):return 'spans',''
    import bisect
    lo=bisect.bisect_left(offset,indices[0])
    hi=bisect.bisect_right(offset,indices[-1])
    if lo==hi or offset[lo]!=indices[0]or offset[hi-1]!=indices[-1]:return 'inexact',''
    # Start with symmetrical 16-character flanks. The long single flank
    # handles marks very close to either page edge; never use the other
    # side of a physical page break as printed evidence.
    hits=set()
    for a,b in [(16,16),(48,0),(0,48)]:
        if lo<a or hi+b>len(raw):continue
        region=raw[lo-a:hi+b]
        witness=raw[lo-a:lo]+raw[hi:hi+b]
        if sum(x.isalnum()for x in witness)<20 or len(set(witness))<9:continue
        if one(before,region)!=(p,lo-a):continue
        target=one(after,region)
        if target is None:continue
        q,j=target;start=j+a;stop=start+hi-lo
        text,_,loc,letters,_=after[q]
        if start and loc[start]==loc[start-1]or stop<len(loc)and loc[stop]==loc[stop-1]:continue
        pts=[list(pt)for pt in letters[loc[start]:loc[stop-1]+1]]
        if not pts or points_in(text,boxes(text,pts))!=pts:continue
        hits.add(fingerprint(q,pts))
    return ('ambiguous','')if len(hits)>1 else('unique',next(iter(hits)))if hits else('not_supported','')
def freeze():
    root.mkdir(exist_ok=True)
    registration=read(lab/'registration.json')
    plan=dict(algorithm=sha(A),helper=sha(A.parent/'gold.py'),plan=sha(A.parent/'window-plan.md'),
              registration=sha(lab/'registration.json'),bookCount=len(registration['books']))
    keep(root/'plan.json',plan)
    out={};agg=Counter()
    for name,s in sorted(registration['books'].items()):
        d=lab/'pairs'/name
        assert sha(d/'lock.json')==s
        lock=read(d/'lock.json')
        assert lock['personal']is False and lock['split']=='reviews'
        assert lock['gold']==sha(d/'truth.json')and lock['input_sha256']==[sha(d/x)for x in ('old.pdf','new.pdf')]
        truth=read(d/'truth.json')
        subprocess.run([sys.executable,A.parent/'ramcheck.py','3820','27200'],check=True,stdout=subprocess.DEVNULL)
        with fitz.open(d/'old.pdf')as a,fitz.open(d/'new.pdf')as b:
            left=catalog(a);right=catalog(b)
            for k,t in sorted(truth.items()):
                kind,target=independent(dict(source=t['source'],before=t['before']),left,right)
                confirmed=t['page']is not None
                previous=fingerprint(t['page'],t['after'])if confirmed else ''
                label=('known'if confirmed else 'unknown')+'_'+kind
                if previous and target and previous!=target:label='conflict'
                out[name+'/'+k]=dict(previous=previous,window=target,label=label)
                agg[label]+=1
            del left,right
        gc.collect();fitz.TOOLS.store_shrink(97)
    keep(root/'labels.json',out)
    keep(root/'sealed.json',dict(registered=sha(root/'plan.json'),items=sha(root/'labels.json'),counts=dict(agg)))
    print(lab.name,len(out),dict(agg),flush=True)
def compute(items,ledger):
    out={};counts={}
    for path in ledger:
        tmp=defaultdict(Counter);seen=defaultdict(set)
        with path.open(encoding='utf8',newline='')as input:
            for rec in csv.DictReader(input):
                key=rec['id'];name=rec['method']
                assert key not in seen[name]
                seen[name].add(key)
                ref=items[key];q=tmp[name]
                proposed=rec['prediction']
                if ref['previous']:
                    assert ref['previous']==rec['truth']
                    continue
                q['unknown']+=1
                if proposed:q['placed']+=1
                if ref['window']:
                    q['supported']+=1
                    tag='held'if not proposed else 'exact'if proposed==ref['window']else 'other'
                    q[tag]+=1
                elif proposed:q['open']+=1
        for name,v in tmp.items():
            assert name not in out and seen[name]==items.keys()
            assert v['exact']+v['other']+v['held']==v['supported']
            assert v['exact']+v['other']+v['open']==v['placed']
            out[name]={k:v[k]for k in ('unknown','placed','supported','exact','other','held','open')}
    return out
def grade():
    seal=read(root/'sealed.json')
    assert seal['items']==sha(root/'labels.json')and seal['registered']==sha(root/'plan.json')
    items=read(root/'labels.json')
    exam=[lab/'ledger/results.csv',lab/'selector/final/results.csv']
    values=compute(items,exam)
    keep(root/'audit.json',dict(seal=sha(root/'sealed.json'),sources=list(map(sha,exam)),methods=values))
    for k,v in values.items():print(k,*v.values())
if __name__=='__main__':grade()if '--grade'in sys.argv else freeze()
