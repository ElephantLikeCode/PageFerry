"""Illustrated device manual marks, independent of all transfer programs."""
from guide_cn_fetch import *
assert base==Path(os.environ['PF_LAB']).resolve()
from acl_stage import clean,annotate,flat_at,visible,key,local_changes,fitz,lines,Counter,defaultdict
from acl_boundary import BoundaryIndex
import gc
def find(A,B,k,pts,r):
    l=A.first[k][0].get(tuple(pts[0]))
    if l is None or l<r:return 'margin'
    quote=flat_at(A.text[k],pts,0);end=l+len(quote)
    raw=A.pages[0][k];term=raw[l-r:end+r]
    if not quote or any(x in term for x in ['\ufffd','\0'])or len(term)!=r*2+len(quote)or A.unique(term,0)!=(k,l-r):return 'source'
    first=A.point(k,l,end)
    if not first or first[0]!=pts:return 'edge'
    dest=B.unique(term,0)
    if not dest:return 'target'
    page,loc=dest;after=B.point(page,loc+r,loc+r+len(quote))
    if not after:return 'bounds'
    return page,after[0]
arms=('han','number','short','phrase','line')
def selections(line,name,k,j,arm):
    length=len(line)
    if not 1<=length<=240:return
    seed=key(name,k,arm,j,'width')
    if arm=='han':
        for n,(c,_)in enumerate(line):
            if re.fullmatch('[\u3400-\u4dbf\u4e00-\u9fff]',c):yield n,n+1
    elif arm=='number':
        for b,e in (t.span()for t in re.finditer(r'(?<![0-9])[0-9]{1,8}(?![0-9])',''.join(c if len(c)==1 else' 'for c,_ in line))):yield b,e
    elif arm=='line':
        if 19<=length<=65:yield 0,length
    else:
        width=2+seed[0]%5 if arm=='short'else 8+seed[1]%11
        if length>=width:
            i=int.from_bytes(seed[2:5],'big')%(length-width+1)
            yield i,i+width
def take(A,name):
    occupied=defaultdict(set)
    missing=Counter();chosen=[]
    for k,t in enumerate(A.text):
        for arm in arms:
            choices=[(key(name,k,arm,j,b,e),j,b,e) for j,q in enumerate(t)for b,e in selections(q[1],name,k,j,arm)]
            for _,j,b,e in sorted(choices):
                pts=[[j,z]for z in range(b,e)]
                if occupied[k].intersection(map(tuple,pts)):continue
                cut=flat_at(t,pts,0)
                if '\ufffd'in cut or '\0'in cut or len(cut)<len(pts)//2 or not any(c.isalnum()for c in cut):continue
                geom=visible(t,pts)
                if not geom:continue
                chosen.append((k,arm,pts,geom));occupied[k].update(map(tuple,pts));break
            else:missing[arm]+=1
    assert len(chosen)+sum(missing.values())==len(A.text)*len(arms)
    return chosen,occupied,missing
def prepare(k,files):
    old,o=clean(files[0]);new,v=clean(files[1])
    if (o,v)!=('ok','ok'):return dict(status='preflight',reasons=[o,v])
    with fitz.open(stream=old,filetype='pdf')as a,fitz.open(stream=new,filetype='pdf')as b:
        A=BoundaryIndex(a)
        picks,occupied,missing=take(A,k)
        B=BoundaryIndex(b)
        measures=[];flow=Counter()
        for page,arm,pts,geom in picks:
            slot=dict(source=page,before=pts,stratum=arm)
            result=find(A,B,page,pts,32)
            if isinstance(result,str):
                second=find(A,B,page,pts,16)
                if isinstance(second,str):
                    flow[result+'/'+second]+=1
                    slot.update(kind='unknown',page=None,after=[],literal=False)
                else:
                    slot.update(kind='shorter',page=second[0],after=second[1],literal=True)
            else:slot.update(kind='printed',page=result[0],after=result[1],literal=True)
            measures.append((slot,geom))
        measures.extend(local_changes(k,A,B,occupied))
        measures.sort(key=lambda z:(z[0]['source'],z[0]['before'][0]))
        if not measures:return dict(status='empty',source=len(a),target=len(b),skip=dict(missing))
        annotated=annotate(a,measures)
        slots={'case-%04d'%j:t for j,(t,_)in enumerate(measures,1)}
        kinds=Counter(q['kind']for q in slots.values())
        folder=base/'pairs'/k
        filesig=[pin(folder/'old.pdf',annotated),pin(folder/'new.pdf',new)]
        with fitz.open(stream=annotated,filetype='pdf')as reopened:
            assert [lines(p)for p in reopened]==A.text
        assert not any(list(p.annots())for p in b)
        lock=dict(n=len(slots),input_sha256=filesig,gold=pin(folder/'truth.json',slots),group='edition',personal=False,split='hold',original=[sha(z)for z in files],kind=dict(kinds))
        return dict(status='ok',lock=pin(folder/'lock.json',lock),n=len(slots),kind=dict(kinds),source=len(a),target=len(b),skip=dict(missing),unknown=dict(flow),
          input=filesig,truth=lock['gold'])

def stage():
    assert cohort()=='9e22131fe5e605afee765cde9c1d101f2e645296d430a34ad0fb181d0ba411e5'
    records=read(base/'received.json')
    catalog,pairs=files()
    assert records['selection']==cohort()and set(records['retrieved'])==set(catalog)
    script=['guide_cn_reference.py','guide_cn_fetch.py','guide_cn.md','acl_stage.py','acl_boundary.py','gold.py']
    plan=pin(base/'reference.json',dict(source=sha(base/'received.json'),code={k:sha(here/k)for k in script}))
    books={}
    for label,codes in sorted(pairs.items()):
        assets=[records['retrieved'][name]for name in codes]
        if any(t['status']!='pdf'for t in assets):
            books[label]=dict(status='missing',reasons=[t['status']for t in assets])
            continue
        inputs=[original(name)for name in codes]
        assert [sha(p)for p in inputs]==[t['sha']for t in assets]
        sizes=[]
        for p in inputs:
            with fitz.open(p)as doc:sizes.append(len(doc))
        if min(sizes)<=1:
            books[label]=dict(status='placeholder',sizes=sizes)
            continue
        v=prepare(label,inputs);books[label]=v
        print(label,v['status'],v.get('source'),v.get('target'),v.get('kind',v.get('reasons')),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    print('reference',pin(base/'combined.json',dict(books=books,plan=plan)))
if __name__=='__main__':stage()
