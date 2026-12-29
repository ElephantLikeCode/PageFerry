"""Reconstruct unlabelled pairs from the identical ledger observations.
Use data from the original series or the independent NUL supplement.
Do not make any network call. Never export quoted text or renderings."""
import sys,os,gc,subprocess,csv
from pathlib import Path
from collections import Counter,defaultdict
if Path(os.environ['PF_LAB']).resolve().name=='world-supplement':
    from world_retry import trial
else:import world_trial as trial
from world_trial import available,base,here,pin,read,sha,grade
from acl_width import observe
from acl_blind import draw
from acl_stage import lines,fitz,boxes
class BoundaryIndex:
    def __init__(self,book):self.text=[lines(p)for p in book]
home=base/'sight'
corpus=base/'public/positions.csv'
view={'s':'same','b':'bounds','c':'changed','w':'different','?':'unclear'}
def study():
    ledger=base/'public/ledger.json'
    report=read(ledger)
    assert report['data']==sha(corpus)
    assert report['study']==sha(base/'registration.json')
    with corpus.open(encoding='utf8')as f:
        rows=[a for a in csv.DictReader(f)if a['kind']=='unknown']
    shared=sorted({r['id']for r in rows})
    modes=sorted({r['method']for r in rows})
    assert len(rows)==len(modes)*len(shared)
    candidates={r['id']+'/'+r['prediction']for r in rows if r['prediction']}
    order=sorted(candidates,key=lambda k:sha(('open-recheck-854/'+k).encode()))
    plan=dict(ledger=sha(ledger),scripts={k:sha(here/k)for k in ['world_sight.py','world-sight.md','acl_width.py','acl_blind.py','world_trial.py']},
        modes=modes,shared=shared,order=order)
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
        subprocess.run([sys.executable,here/'ramcheck.py','3790','36000'],check=True,stdout=subprocess.DEVNULL)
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
        subprocess.run([sys.executable,here/'ramcheck.py','3600','23000'],check=True,stdout=subprocess.DEVNULL)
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
    scores=dict(explicit=defaultdict(Counter),dated=defaultdict(Counter))
    for a in rows:
        v=tally[a['id']+'/'+a['prediction']]if a['prediction']else ('none'if a['result']=='defer'else'absent')
        scores[a['arm']][a['method']][v]+=1
    for side,methods in scores.items():
        for who,c in sorted(methods.items()):
            assert sum(c.values())==sum(int(k.startswith('he'if side=='explicit'else'hi'))for k in shared)
            if who in ('pfguard','gamma','gamma_plain','hypothesis','zotero'):print(side,who,dict(c))
    print('sealed',pin(home/'decisions.json',dict(plan=token,screens=sha(home/'screens.json'),flags=tally,scores=scores)))
if __name__=='__main__':
    cfg=study()
    print('pinned',cfg[0],len(cfg[1]),len(cfg[2]),flush=True)
    if sys.argv[1]=='stage':
        gather(*cfg)
        render(*cfg)
    if sys.argv[1]=='judge':judge(cfg,''.join(sys.argv[2:]))
