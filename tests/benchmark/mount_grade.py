"""Check transformed marks against the intended top-left physical location.
The transformation is given by the experiment design, never inferred
from an application's placement. Old and new bodies stay private to
the local replay folder.
The page-map and plugin modes are candidate positions only. They cannot earn file credit.
"""
from pen_run import *
# Same counters and 0.08 point criterion as pen_score.py.
# These split sizes are determined by the composite registration.
from native_score import bind,same,tone,base_text
import fitz,csv,gc
from collections import Counter,defaultdict
import numpy as np
def check(doc,i):
    p=doc[i]
    diff=[]
    for flag in (False,True):
        pix=p.get_pixmap(annots=flag,alpha=False)
        diff.append(np.frombuffer(pix.samples,dtype='uint8').reshape(pix.height,pix.width,pix.n))
    return np.max(np.abs(diff[0].astype(np.int16)-diff[1]),axis=2)
def painted(pg,points,d):
    u=[z for c in points for z in c[::2]]
    v=[z for c in points for z in c[1::2]]
    if not u or not v:return False
    rect=fitz.Rect(min(u)-2,min(v)-2,max(u)+2,max(v)+2)*pg.rotation_matrix
    x,y,r,t=rect.irect
    return np.count_nonzero(d[max(0,y):max(0,t),max(0,x):max(0,r)]>12)>=6
def prop(a,p,doc):
    idx=p.get('pageIndex',-1)
    if not isinstance(idx,int)or idx<0 or idx>=len(doc):return None
    pts=[]
    for stroke in p.get('paths')or[]:
        if len(stroke)%2:return None
        pts.append([q for i in range(0,len(stroke),2)for q in fitz.Point(stroke[i:i+2])*doc[idx].transformation_matrix])
    return dict(id=a['id'],pts=pts,kind='Ink',page=idx)
def apply_grid(paths,placement):
    s,x,y=placement
    return [[v*s+(x if j%2==0 else y)for j,v in enumerate(line)]for line in paths]
def details(book,items):
    byid={t['xref']:t for t in items}
    for p in book:
        for a in p.annots():
            t=byid[a.xref]
            t.update(box=list(a.rect),width=a.border['width'],hasAP=book.xref_get_key(a.xref,'AP')[0]=='dict')
def mapping(m,seq,old,plain,meta,tag):
    i=m['page']
    if meta['sheets'][i]!='keep':return
    j=seq.index(i)
    assert seq.count(i)==1
    pts=m['pts']
    if tag=='map_manual':pts=apply_grid(pts,meta['transforms'][j])
    if tag=='map_box':
        a,b=old[i].rect,plain[j].rect
        pts=[[c*(b.width/a.width if t%2==0 else b.height/a.height)for t,c in enumerate(l)]for l in pts]
    return dict(id=m['id'],page=j,pts=pts,kind='Ink')
def report(split,names,partial):
    registry=seal()
    total=registry['work'][split]['marks']
    strokes=registry['work'][split]['strokes']
    results=[];summary={};cases={};stamps={}
    for tag in names:
        service=tag.removesuffix('_top')
        oracle=tag in ('map','map_box','map_manual')
        plugin=oracle or service in ('zotero','margin11')
        values=[];cases[tag]={}
        for d,fs,sig in available(split):
            folder=DATA/'outputs'/service/d.name
            rec=folder/'run.json'
            if oracle:
                run=dict(ok=True)
            else:
                if not rec.exists():
                    if partial:continue
                    raise FileNotFoundError(str(rec))
                run=read(rec);stamps[service+'/'+d.name]=sha(rec)
                assert run['input_sha256']==sig
                for f,stamp in run.get('out',{}).items():assert sha(folder/f)==stamp
                if service.startswith('pf')and run['ok']:
                    assert run['qa']==sha(DATA.parent/APPS[service.split('_')[0]])
            meta=read(d/'lock.json')
            assert meta['map']==sha(d/'lookup.json')
            seq=read(d/'lookup.json')
            path=folder/'raw.pdf'
            pdf=bool(run['ok']and not plugin and path.is_file())
            with fitz.open(fs[0])as old,fitz.open(fs[1])as plain:
                source=bind(scan(old),True);stats=Counter()
                details(old,source)
                assert len(source)==meta['n']and len(source)==len(set(m['id']for m in source))
                out=fitz.open(path)if pdf else None
                positions=[];inkpages=set()
                if pdf:
                    assert len(out)==len(plain)
                    positions=bind(scan(out),False)
                    details(out,positions)
                    for i,p in enumerate(out):
                        q=plain[i]
                        stats['text']+=int(base_text(p)!=base_text(q))
                        stats['boxes']+=int((p.rect,p.cropbox,p.mediabox,p.rotation)!=(q.rect,q.cropbox,q.mediabox,q.rotation))
                        a=p.get_pixmap(matrix=fitz.Matrix(.84,.84),annots=False);b=q.get_pixmap(matrix=fitz.Matrix(.84,.84),annots=False)
                        stats['background']+=int((a.width,a.height,a.samples)!=(b.width,b.height,b.samples))
                elif oracle:
                    positions=[q for m in source if(q:=mapping(m,seq,old,plain,meta,tag))]
                elif plugin and run['ok']:
                    entries=read(folder/'positions.json')
                    index={o['key']:o for o in entries}
                    assert len(index)==len(entries)
                    counts=Counter()
                    for m in source:
                        i=m['page'];k=f"ink-{i}-{counts[i]}";counts[i]+=1
                        o=index.get(k)
                        if not o:continue
                        stats['proposals']+=1
                        choice=(o['positions']or[None])[0]if tag.endswith('_top')else o.get('recommended')
                        if not choice:continue
                        sent=prop(m,choice,plain)
                        if sent:positions.append(sent)
                        else:stats['invalid']+=1
                groups=defaultdict(list)
                for hit in positions:groups[hit['id']].append(hit)
                extra=sum(max(0,len(z)-int(k in {m['id']for m in source}))for k,z in groups.items())
                cases[tag][d.name]=dict(ok=run['ok'],wrote=pdf,objects=len(positions),extras=extra,info=dict(stats),
                    error=run.get('error',''),sec=round(run.get('sec',0),3))
                used=-1;matrix=None
                for m in source:
                    items=groups.get(m['id'],[])
                    page=m['page'];truth=meta['sheets'][page];expected=truth=='keep'
                    box=geometry=style=mark=id_ok=correct=samepage=matching=seen=False
                    target=apply_grid(m['pts'],meta['transforms'][seq.index(page)])if expected else []
                    width_ok=rect_ok=appearance=False
                    if len(items)==1:
                        h=items[0];j=h['page']
                        samepage=seq[j]==page
                        matching=expected and h['kind']=='Ink'and same(target,h['pts'])
                        geometry=samepage and matching
                        if pdf:
                            style=geometry and tone(m,h)
                            id_ok=m['msg']==h['msg']and m['author']==h['author']
                            correct=geometry and id_ok
                            if correct and expected:
                                if j!=used:used=j;matrix=check(out,j)
                                seen=painted(out[j],target,matrix)
                                scale=meta['transforms'][j][0]
                                width_ok=abs(h['width']-m['width']*scale)<=.01
                                rect_ok=same([h['box']],apply_grid([m['box']],meta['transforms'][j]))
                                appearance=h['hasAP']
                    state='failed'if not run['ok']else'defer'if not items else'multiple'if len(items)>1 else'nontarget'if not expected else'page'if not samepage else'geometry'if not matching else'position'if plugin else'metadata'if not id_ok else'exact'
                    values.append(dict(id=d.name+'/'+m['id'],method=tag,truth=truth,lane=meta['lanes'][page],rotation=meta['rotations'][page],
                      strokes=len(m['pts']),vertices=sum(len(z)//2 for z in m['pts']),written=len(items),page=int(samepage),
                      geometry=int(geometry),exact=int(correct and expected),position=int(geometry and expected),color=int(style and expected),
                      visible=int(seen),width=int(width_ok),rect=int(rect_ok),hasAP=int(appearance),strict=int(seen and style and width_ok and rect_ok and appearance),failed=int(not run['ok']),state=state))
                if out:out.close()
            gc.collect();fitz.TOOLS.store_shrink(92)
        if partial and len(values)!=total:continue
        assert len(values)==len(set(z['id']for z in values))==total
        assert sum(r['strokes']for r in values)==strokes
        results.extend(values)
        def stats(rows):
            take=[r for r in rows if r['truth']=='keep']
            neg=[r for r in rows if r['truth']!='keep']
            return dict(n=len(rows),known=len(take),records=sum(r['written']for r in rows),attempt=sum(bool(r['written'])for r in take),
              position=sum(r['position']for r in take),exact=sum(r['exact']for r in take),color=sum(r['color']for r in take),
              visible=sum(r['visible']for r in take),width=sum(r['width']for r in take),rect=sum(r['rect']for r in take),
              hasAP=sum(r['hasAP']for r in take),strict=sum(r['strict']for r in take),unavailable=sum(r['failed']for r in take),reasons=dict(Counter(r['state']for r in take)),
              withheld=sum(r['state']=='defer'for r in take),negative=dict(Counter(r['truth']for r in neg)),
              placed=dict(Counter(r['truth']for r in neg if r['written'])),failedNegative=sum(r['failed']for r in neg))
        row=stats(values)
        row.update(byLayer={k:stats([r for r in values if r['lane']==k])for k in sorted({r['lane']for r in values})},
            turned=stats([r for r in values if r['rotation']]),objects=sum(r['objects']for r in cases[tag].values()),
            extra=sum(r['extras']for r in cases[tag].values()),files=sum(r['wrote']for r in cases[tag].values()),
            failures=sum(not r['ok']for r in cases[tag].values()),plugin=plugin,oracle=oracle)
        summary[tag]=row
        print(tag,*[row[t]for t in ['known','attempt','position','exact','visible','failures','extra','placed']],flush=True)
    if not summary:return
    out=DATA/('preview'if partial else'ledger')/split
    out.mkdir(parents=True,exist_ok=True)
    for name,data in [('tables',summary),('cases',cases),('verified',stamps)]:save(out/(name+'.json'),data)
    with (out/'results.csv').open('w',encoding='utf8',newline='')as f:
        w=csv.DictWriter(f,fieldnames=list(results[0]),lineterminator='\n')
        w.writeheader();w.writerows(results)
