"""Remove, duplicate and shuffle actual target pages, without changing the
shared reference marks. These are deliberate safety challenges, not new
independent examples of revision. Multi-target means no unique answer."""
from gold import *
import random,shutil
def make(tag):
    f=pairs/('db'+tag)
    if not (f/'lock.json').exists():return
    g=pairs/('neg'+tag)
    if (g/'lock.json').exists():return
    g.mkdir(parents=True,exist_ok=True)
    refs=read(f/'truth.json')
    rng=random.Random(int(order('db-controls-v1-'+tag),16))
    pages=sorted(set(r['page']for r in refs.values()))
    rng.shuffle(pages)
    mode={p:['drop','double','keep'][j%3]for j,p in enumerate(pages)}
    with fitz.open(f/'new.pdf')as b,fitz.open()as out:
        seq=[p for p in range(len(b))if mode.get(p,'keep')=='keep']
        for p in pages:
            if mode[p]=='double':seq.extend([p,p])
        rng.shuffle(seq)
        for j,p in enumerate(seq):
            out.insert_pdf(b,from_page=p,to_page=p,annots=False,widgets=False,links=False,final=j==len(seq)-1)
        (g/'new.pdf').write_bytes(out.tobytes(garbage=3,deflate=True,no_new_id=True))
        for k,r in refs.items():
            p=r['page']
            r['positive_kind']=r['kind'];r['kind']=mode[p];r['original_target']=p
            r['targets']=[j for j,z in enumerate(seq)if z==p]
            r['page']=seq.index(p) if mode[p]=='keep' else None
            for j in r['targets']:assert lines(out[j])==lines(b[p])
    shutil.copyfile(f/'old.pdf',g/'old.pdf')
    dump(g/'truth.json',refs)
    lock=dict(group='controls',edition=tag,split='shortneg',personal=False,n=len(refs),gold=sha(g/'truth.json'),strata=dict(Counter(r['kind']for r in refs.values())),input_sha256=[sha(g/n) for n in ('old.pdf','new.pdf')])
    dump(g/'lock.json',lock)
    print(tag,lock['strata'],flush=True)
if __name__=='__main__':
    from deb import languages
    for tag in languages:make(tag.replace('_','').lower())
