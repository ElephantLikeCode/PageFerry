"""Native geometry strict readback plus a relaxed one-to-one box match.
The two Zotero rows are Ink position suggestions only. Unmatched fallback
coordinates are kept separate. They are not a set of exported annotations."""
from moz import *
def near(a,b):
    if a[:3]!=b[:3]:return False
    r,s=a[3],b[3]
    u=r&s;area=u.width*u.height
    total=r.width*r.height+s.width*s.height-area
    return area>=.90*total if total>0 else max(abs(x-y)for x,y in zip(r,s))<.08
def exact(a,b):
    return a[:3]==b[:3] and len(a[-1])==len(b[-1]) and all(abs(x-y)<.08 for x,y in zip(a[-1],b[-1]))
def match(src,dst,test):
    parent={}
    def assign(i,used):
        for j,m in enumerate(dst):
            if j in used or not test(src[i],m):continue
            used.add(j)
            if j not in parent or assign(parent[j],used):
                parent[j]=i;return True
        return False
    for i in range(len(src)):assign(i,set())
    return parent
def take(pg,x,idx):
    kind,pts,note=measure(x)
    if kind=='Ink':
        # Preserve stroke boundaries as well as coordinates.
        pts=[len(x.vertices),*[len(y)for y in x.vertices],*pts]
    return (idx,kind,note,x.rect,pts)
def ink_range(paths):
    return fitz.Rect(min(v for q in paths for v in q[::2]),min(v for q in paths for v in q[1::2]),
                 max(v for q in paths for v in q[::2]),max(v for q in paths for v in q[1::2]))
def inspect_zotero(d,seq,src,doc,sigs):
    folder=DATA/'outputs/zotero'/d.name
    r=read(folder/'run.json')
    assert r['ok'] and r['input_sha256']==sigs and r['out']['positions.json']==sha(folder/'positions.json')
    zo={z['key']:z for z in read(folder/'positions.json')if z['key'].startswith('ink-')}
    out=[]
    for label in ('zotero','zotero_top'):
        status=Counter();exact_count=near_count=onpage=given=0
        for p in src:
            m=~p.transformation_matrix
            for j,a in enumerate(p.annots()):
                if a.type[1]!='Ink':continue
                index=seq.index(p.number)
                paths=[[v for pt in stroke for v in fitz.Point(pt)*m] for stroke in a.vertices]
                z=zo[f'ink-{p.number}-{j}']
                status[z['status']]+=1
                o=z.get('recommended')if label=='zotero' else (z.get('positions')or[None])[0]
                if not o:continue
                given+=1
                if o['pageIndex']!=index:continue
                onpage+=1
                proposed=o['paths']
                if len(paths)==len(proposed)and all(len(x)==len(y)and all(abs(v-w)<.08 for v,w in zip(x,y))for x,y in zip(paths,proposed)):exact_count+=1
                near_count+=int(near((index,'Ink','',ink_range(paths)),(index,'Ink','',ink_range(proposed))))
        assert sum(status.values())==len(zo)==15
        out.append(dict(pair=d.name,tool=label,total=15,exact=exact_count,near=near_count,provided=given,right_page=onpage,status=dict(status)))
    return out
def compute():
    stats=read(DATA/'geometric.json')
    results=[]
    for d,fs,sig in available('geometry'):
        seq=read(d/'lookup.json')
        with fitz.open(fs[0])as src,fitz.open(fs[1])as dst:
            expected=[take(p,a,seq.index(p.number))for p in src for a in p.annots()]
            full=Counter(r[1]for r in expected)
            assert len(expected)==53
            for row in stats:
                if row['pair']!=d.name:continue
                file=DATA/'outputs'/row['tool']/d.name/'raw.pdf'
                observed=[]
                if file.exists():
                    with fitz.open(file)as pdf:
                        observed=[take(p,a,p.number)for p in pdf for a in p.annots()]
                strict=match(expected,observed,exact)
                bbox=match(expected,observed,near)
                close=match(expected,observed,lambda x,y:exact(x,y)or near(x,y))
                got=Counter(expected[v][1] for v in strict.values())
                dif=Counter(row.get('extra',{}))
                info=dict(pair=d.name,tool=row['tool'],total=len(expected),provided=len(observed),exact=len(strict),near=len(close),bbox=len(bbox),
                    kinds=dict(full),correct=dict(got),extra=dict(dif),max_delta=row.get('max_delta'),changed_text=row.get('changed_text'),
                    ok=row.get('ok'),file=file.exists())
                results.append(info)
                print(d.name,row['tool'],len(strict),len(close),len(observed),got['Ink'])
            results.extend(inspect_zotero(d,seq,src,dst,sig))
            for item in results[-2:]:
                print(d.name,item['tool'],item['exact'],item['near'],item['provided'],item['status'])
    save(DATA/'shape-summary.json',results)
if __name__=='__main__':compute()
