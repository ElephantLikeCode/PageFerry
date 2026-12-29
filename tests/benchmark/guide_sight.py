"""Post hoc visual inspection, separated from the pre-run lexical labels.
Only the original scoring functions reconstruct regions; no reruns of tools.
"""
from guide_cn_trial import *
from acl_width import observe
from acl_blind import BoundaryIndex,boxes,draw
from collections import Counter,defaultdict
import csv,gc,subprocess
home=base/'second-sight'
review=base/'comparison/screen.json'
corpus=base/'public/positions.csv'
less=('pf099','gamma_plain','margin11')
view={'s':'same','b':'bounds','c':'changed','w':'different','?':'unclear'}
def key(label,t):return sha(('cn recheck 47913 / '+label+' / '+t).encode())
def study():
    ledger=base/'public/ledger.json'
    report=read(ledger)
    assert sha(ledger)=='ee66d4828727ad32664fce5dace891500ad4f8dd30361ddb0edd4aa7ef2e037c'
    assert report['data']==sha(corpus)
    prior=read(base/'comparison/checked.json')
    assert prior['inputs']==sha(review)
    labels=read(review)['labels']
    candidates=sorted(k for k,r in labels.items()if r['basis']=='unknown')
    assert len(candidates)==731
    shared=sorted(k for d in sorted({t.split('/')[0]for t in candidates})
        for k in sorted([a for a in candidates if a.split('/')[0]==d],key=lambda a:key('sample',a))[:4])
    candidates=set(candidates)
    with corpus.open(encoding='utf8')as f:
        rows=[a for a in csv.DictReader(f)if a['id']in candidates]
    assert len(rows)==731*21
    chosen={a['id']+'/'+a['prediction'] for a in rows if a['prediction']and(a['method']in less or a['id']in shared)}
    order=sorted(chosen,key=lambda a:key('review',a))
    plan=dict(ledger=sha(ledger),blind=sha(review),scripts={k:sha(here/k)for k in ['guide_sight.py','guide_sight.md','acl_width.py','acl_blind.py','guide_cn_trial.py']},
         complete=list(less),shared=shared,order=order)
    token=pin(home/'plan.json',plan)
    return token,shared,order,rows
def gather(token,shared,order,rows):
    ledger=read(base/'public/ledger.json')
    for d,files,x in available('hold'):
        label=d.name
        wanted=[k for k in order if k.startswith(label+'/')]
        dest=home/'coords'/(label+'.json')
        if dest.exists():
            assert read(dest)['token']==token
            continue
        subprocess.run([sys.executable,here/'ramcheck.py','3450','36000'],check=True,stdout=subprocess.DEVNULL)
        book=read(base/'registration.json')
        regions={}
        seen=set()
        for t in book['methods']+['selector']:
            f=base/'measure'/t/(label+'.json')
            assert sha(f)==ledger['checks'][label+'/'+t]['score']
            measured=read(f)
            ids={v['id']+'/'+v['prediction']for v in measured['data']if v['prediction']}
            missing=ids.intersection(wanted).difference(regions)
            if not missing:continue
            seen.add(t)
            data,coords,h=observe(d,files,x,t)
            assert h==sha(f)
            for k in missing:
                p=k.split('/')[-1]
                if p=='multiple':regions[k]=None
                else:
                    z=coords[p]
                    assert grade.fp(*z)==p
                    regions[k]=z
            gc.collect();fitz.TOOLS.store_shrink(87)
        assert set(regions)==set(wanted)
        pin(dest,dict(token=token,regions=regions,modes=sorted(seen)))
        print('decoded',label,len(wanted),len(seen),flush=True)
def render(token,shared,order,rows):
    cells={}
    for d,files,x in available('hold'):
        label=d.name
        cache=read(home/'coords'/(label+'.json'))
        assert cache['token']==token
        regions=cache['regions']
        if not regions:continue
        source=read(d/'truth.json')
        with fitz.open(files[0])as old,fitz.open(files[1])as new:
            a=BoundaryIndex(old);b=BoundaryIndex(new)
            for k,value in regions.items():
                n=order.index(k)+1
                link=home/'internal'/('%03d.pdf'%n)
                ref=source[k.split('/')[1]]
                i=ref['source'];z=ref['before']
                assert ref['kind']=='unknown'
                u=boxes(a.text[i],z)
                j,y=value or (None,None)
                if value:assert k.endswith('/'+grade.fp(j,y))
                v=boxes(b.text[j],y)if y and 0<=j<len(new)else []
                cells[k]=dict(number=n,image=bool(u and v))
                if not u or not v or link.exists():continue
                with fitz.open()as doc:
                    page=doc.new_page(width=746,height=99)
                    page.insert_text((3,18),str(n),fontsize=11)
                    draw(page,old,i,u,fitz.Rect(27,2,381,97))
                    draw(page,new,j,v,fitz.Rect(390,2,744,97))
                    pin(link,doc.tobytes(garbage=4,no_new_id=True,deflate=True))
            del a,b
        gc.collect();fitz.TOOLS.store_shrink(93)
    assert set(order)==set(cells)
    for ix in range(0,len(order),8):
        batch=order[ix:ix+8]
        out=home/('frames/look-%02d.png'%(ix//8))
        if out.exists():continue
        with fitz.open()as volume:
            leaf=volume.new_page(width=746,height=len(batch)*100)
            for j,k in enumerate(batch):
                n=cells[k]['number'];y=j*100
                if cells[k]['image']:
                    with fitz.open(home/'internal'/('%03d.pdf'%n))as v:
                        leaf.show_pdf_page(fitz.Rect(0,y,746,y+99),v,0)
                else:leaf.insert_text((4,y+18),str(n)+' no glyphs')
                leaf.draw_line((0,y+99),(746,y+99),width=.6,color=(.8,.8,.8))
            pin(out,leaf.get_pixmap(matrix=fitz.Matrix(1.85,1.85)).tobytes('png'))
    print('images',len(order),sum(bool(u['image'])for u in cells.values()),pin(home/'screens.json',dict(plan=token,entries=cells)))
def judge(cfg,flags):
    token,shared,order,rows=cfg
    presented=read(home/'screens.json')
    assert presented['plan']==token
    assert len(flags)==len(order),(len(flags),len(order))
    tally={k:view[z]for k,z in zip(order,flags)}
    for k,z in tally.items():assert presented['entries'][k]['image']or z=='unclear'
    scores=dict(shared=defaultdict(Counter),complete=defaultdict(Counter))
    for a in rows:
        who=a['method']
        for scope in ['shared','complete']:
            if (a['id']not in shared if scope=='shared'else who not in less):continue
            v=tally[a['id']+'/'+a['prediction']]if a['prediction']else 'noPlace'
            scores[scope][who][v]+=1
    for k,v in scores.items():
        for who,c in sorted(v.items()):
            assert sum(c.values())==(len(shared)if k=='shared'else 731)
            print(k,who,dict(c))
    print('sealed',pin(home/'decisions.json',dict(plan=token,screens=sha(home/'screens.json'),flags=tally,scores=scores)))
if __name__=='__main__':
    cfg=study()
    print('pinned',cfg[0],len(cfg[1]),len(cfg[2]),flush=True)
    if sys.argv[1]=='stage':
        gather(*cfg)
        render(*cfg)
    if sys.argv[1]=='judge':judge(cfg,''.join(sys.argv[2:]))
