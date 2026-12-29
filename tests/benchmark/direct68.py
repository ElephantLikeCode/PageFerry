"""Follow-up on coordinate noise, all new releases are reported separately.
Same public files used in the untouched control. No private material.
"""
from authentic import *
from collections import Counter
from grade import lines,points_in
import numpy as np
def vis(doc,y):
    cache={}
    text={}
    for el in y:
        if el['kind']not in ('Highlight','Underline','StrikeOut','Squiggly'):continue
        page=el['page']
        if not page in cache:cache[page]=lines(doc[page])
        boxes=[fitz.Quad([tuple(z[i:i+2])for i in range(k,k+8,2)]).rect for z in el['pts']for k in range(0,len(z),8)]
        pts=tuple(tuple(k)for k in points_in(cache[page],boxes))
        if pts:text[el['xref']]=pts
    return text
def equivalent(src,dst,a,b):
    # Preserve geometry for non-text marks. A text range can also match
    # the same nonempty glyph set on the corresponding target page.
    import copy
    old=copy.deepcopy(a);new=copy.deepcopy(b)
    sets={}
    for group,doc in ((old,src),(new,dst)):
        points=vis(doc,group)
        for el in group:
            if el['xref']in points:
                k=points[el['xref']]
                el['pts']=[[1e8+sets.setdefault(k,len(sets))]]
    return len(match(old,new,'strict'))
def mode(version):
    app=DATA/('test'+version+'.html')
    tag='pf0'+version
    assert version in ('60','61','62','63','64','65','66','68')and app.is_file()
    tests=DATA/'precision-check'
    tests.mkdir(exist_ok=True)
    report=tests/(tag+'.json')
    plan=dict(qa=sha(app),version=tag,source=sha(Path(__file__)),plan=sha(DATA/'authentic/seal.json'),results={})
    if report.is_file():
        old=read(report)
        assert {k:v for k,v in plan.items()if k!='results'}=={k:v for k,v in old.items()if k!='results'}
        plan=old
    else:save(report,plan)
    for key,raw,b,m in items():
        if key in plan['results']:continue
        with tempfile.TemporaryDirectory(prefix='mz',dir=tests)as t:
            start=time.monotonic()
            out=Path(t);res=out/'raw.pdf'
            p=subprocess.run(['node',HERE/'match.mjs',app,raw,b,out],capture_output=True,timeout=360)
            rec=dict(n=m['n'],written=False,provided=0,strict=0,geometry=0,lf=0,visible=0,body=0,streams=0,surface=0,byType={})
            if p.returncode==0 and res.is_file():
                with fitz.open(raw)as before,fitz.open(b)as plain,fitz.open(res)as after:
                    x,y=scan(before),scan(after)
                    assert len(x)==m['n']and len(after)==len(plain)
                    fields=structure(plain,after)
                    strict=match(x,y,'strict')
                    rec.update(written=True,sha=sha(res),provided=len(y),strict=len(strict),byType=dict(Counter(role(q)for q in strict)),
                       geometry=len(match(x,y,'geometry')),lf=len(match(x,y,'lf')),
                       visible=equivalent(before,after,x,y),body=fields.get('text',0),surface=fields.get('surface',0),
                       boxes=fields.get('boxes',0),streams=sum(p.read_contents()!=q.read_contents()for p,q in zip(plain,after)))
                    assert rec['strict']<=rec['lf']<=rec['geometry']<=min(rec['provided'],rec['n'])
                    assert rec['visible']<=min(rec['provided'],rec['n'])
            rec['sec']=round(time.monotonic()-start,2)
        assert [sha(raw),sha(b)]==[m['origin'],m['input_sha256'][1]] and sha(app)==plan['qa']
        plan['results'][key]=rec
        save(report,plan)
        print(key,tag,*[rec[n]for n in ['n','provided','strict','visible','streams','body','surface']],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(95)
    print(tag,{k:sum(row[k]for row in plan['results'].values())for k in ['n','written','provided','strict','geometry','visible','streams','body','surface']})
if __name__=='__main__':mode(sys.argv[1])
