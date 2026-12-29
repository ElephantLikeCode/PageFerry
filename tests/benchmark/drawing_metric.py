"""Read the actual exported annotation layer, separately from appearance.
Vector scoring uses only transformed vertices, not the annotation name.
"""
from drawing_run import *
from collections import Counter,defaultdict
from PIL import Image,ImageFilter,ImageChops
import fitz,hashlib,gc

def matrix(x):
    s,u,v,r=x
    return fitz.Matrix(0,s,-s,0,u,v)if r else fitz.Matrix(s,0,0,s,u,v)
def rect(r,t):return list(fitz.Rect(r)*t)
def mark(x,page,doc,move):
    # PyMuPDF returns unrotated vertex data, but a rendered annotation
    # already incorporates the page's declared viewing rotation.
    s=move[0]
    transform=matrix(move)
    m=page.rotation_matrix*transform
    t=x.type[1]
    ends=tuple(x.line_ends or ())
    if t=='Line'and any(ends):t='Arrow'
    outer=rect(x.rect,m)
    if t in ('Arrow','Line','Polygon','PolyLine'):
        points=[q for p in x.vertices for q in fitz.Point(p)*m]
    else:points=outer
    assert (len(points)>=4 and len(points)%2==0 and all(math.isfinite(q)for q in points))
    appearance=None
    try:
        if not x.rect.is_empty and x.rect.width*x.rect.height<3e5:
            pix=x.get_pixmap(matrix=transform*fitz.Matrix(2,2),alpha=True)
            a=Image.frombytes('L',(pix.width,pix.height),pix.samples[pix.n-1::pix.n]).point(lambda z:255 if z>=24 else 0)
            if a.getbbox():appearance=(pix.x,pix.y,a,hashlib.sha256(pix.samples).digest())
    except Exception:pass
    style=x.border
    return dict(t=t,ends=ends,rect=outer,points=points,note=x.info['content'],by=x.info['title'],
                width=style.get('width',1)*s,dash=[q*s for q in style.get('dashes',[])],
                rgb=x.colors.get('stroke',[]),alpha=x.opacity if x.opacity>=0 else 1.,
                ap=doc.xref_get_key(x.xref,'AP')[0]!='null',visible=appearance)
def distance(x,y):
    return max((abs(a-b)for a,b in zip(x,y)),default=0.)if len(x)==len(y)else math.inf
def coverage(a,b):
    if a is None or b is None:return False,False
    x,y,old,p=a
    u,v,now,q=b
    dx,dy=min(x,u),min(y,v)
    if p==q and (x,y)==(u,v)and old.size==now.size:return True,True
    w=max(x+old.width,u+now.width)-dx;h=max(y+old.height,v+now.height)-dy
    if w*h>4e6:return False,False
    before=Image.new('L',(w,h));after=before.copy()
    before.paste(old,(x-dx,y-dy));after.paste(now,(u-dx,v-dy))
    def check(s,t):
        overlap=ImageChops.multiply(s,t.filter(ImageFilter.MaxFilter(7)))
        return overlap.histogram()[255]>=s.histogram()[255]*.95
    return check(before,after)and check(after,before),False
def identity(doc):
    for p in doc:
        pix=p.get_pixmap(matrix=fitz.Matrix(1,1),alpha=False,annots=False)
        yield (tuple(p.rect),p.rotation,pix.width,pix.height,hashlib.sha256(pix.samples).digest())
def image_recheck(before,after):
    return all(a==b for a,b in zip(identity(before),identity(after)))and len(before)==len(after)
def measures(src,dest,out,truth,had,ok):
    summary=Counter(books=1,failed=int(not ok),file=int(had),reopened=int(out is not None))
    if out:
        summary['body']=int(image_recheck(dest,out))
    source=defaultdict(list);bins=defaultdict(list)
    for i,page in enumerate(src):
        link=truth['dest'][i]
        role=truth['roles'][i]
        for a in page.annots():
            summary.update(marks=1)
            assert (role=='keep')==bool(link)
            if not link:
                summary[role]+=1
                continue
            p,move=link
            m=mark(a,page,src,move)
            m['bucket']=m['t']+('_appearance'if m['ap']else'_bare')
            source[p].append(m)
    skips=Counter()
    if out:
        for p in out:
            seq=truth['pages'].get(str(p.number),'extra')
            for a in p.annots():
                summary.update(written=1)
                if seq!='keep':
                    skips[seq]+=1
                    summary.update(otherPage=1)
                    continue
                bins[p.number].append(mark(a,p,out,[1,0,0,0]))
    classes=defaultdict(Counter)
    for j,srcmarks in source.items():
        outcome=bins[j]
        used=set()
        for m in srcmarks:
            x=Counter(positive=1,comment=int(bool(m['note'])),sourceImage=int(m['visible']is not None))
            # At most one source of each compatible geometry on a sheet.
            options=[(distance(m['points'],n['points']),i)for i,n in enumerate(outcome)
                     if i not in used and m['t']==n['t']and m['ends']==n['ends']]
            err,pos=min(options,default=(math.inf,None))
            if err<=.5:
                used.add(pos)
                n=outcome[pos]
                rgb=distance(m['rgb'],n['rgb'])<=.01
                width=abs(m['width']-n['width'])<=.02
                tone=abs(m['alpha']-n['alpha'])<=.01
                dash=distance(m['dash'],n['dash'])<=.02
                visible,exact=coverage(m['visible'],n['visible'])
                by=m['by']==n['by']
                note=m['note']==n['note']
                styled=rgb and width and tone and dash
                x.update(geometry=1,rect=int(distance(m['rect'],n['rect'])<=.5),author=int(by),text=int(note),
                         commentKept=int(bool(m['note'])and note),metadata=int(by and note),
                         width=int(width),rgb=int(rgb),dash=int(dash),alpha=int(tone),style=int(styled),
                         outputImage=int(n['visible']is not None),pixels=int(exact),paint=int(visible),outputAP=int(n['ap']),
                         complete=int(by and note and styled and visible))
            classes[m['bucket']].update(x)
            summary.update(x)
    summary['unpaired']=summary['written']-summary['geometry']-summary['otherPage']
    assert summary['unpaired']>=0 and sum(skips.values())==summary['otherPage']
    assert summary['marks']==sum(summary[k] for k in ['positive','double','drop','changed'])
    assert summary['geometry']<=min(summary['written'],summary['positive'])
    return dict(summary=dict(summary),rejected=dict(skips),classes={k:dict(v)for k,v in classes.items()})
def score(key,job,tag,path):
    receipt=path/'run.json'
    z=read(receipt)
    assert z['tool']==tag and z['inputs']==job['hashes']and z['pdf']=={p.name:sig(p)for p in path.glob('*.pdf')}
    data=path/'checked.json'
    if not data.exists():
        files=inputs(key,job)
        with fitz.open(files[0])as src,fitz.open(files[1])as dest:
            truth=goal(job)
            raw=path/'raw.pdf'
            try:out=fitz.open(raw)if raw.exists()else None
            except Exception:out=None
            detail=measures(src,dest,out,truth,raw.exists(),z['status']=='ok')
            if out:out.close()
            assert detail['summary']['marks']==job['n']
        fix(data,dict(tool=tag,run=sig(receipt),output=z['pdf'].get('raw.pdf'),elapsed=z['elapsed'],status=z['status'],
                      pairs=z.get('pairs'),calculator=sig(Path(__file__)),**detail))
    item=read(data)
    assert item['run']==sig(receipt)and item['calculator']==sig(Path(__file__))
    return item
def evaluate(tags,phase):
    spec=registered()
    lock=stage2/'scores'/'definition.json'
    pin=dict(rules=sig(here/'drawing_checklist.md'),plan=sig(stage2/'manifest.json'),calculator=sig(Path(__file__)))
    if phase=='pilot':
        assert len(tags)==1
        folder=lab/'books'/'set01'
        with fitz.open(folder/'native.pdf')as f:
            for m in ['reverse','inset','quarter']:
                with fitz.open(folder/(m+'.pdf'))as new,fitz.open(lab/'probe'/m/'out/raw.pdf')as out:
                    p=measures(f,new,out,read(folder/(m+'.json')),True,True)
                    print(m,p['summary'],flush=True)
        return
    fix(lock,pin)
    if phase=='prepare':return
    assert phase in ('design','all')
    for tag in tags:
        items={}
        for i,(key,j)in enumerate(spec['jobs'].items()):
            if phase=='design'and not j['inspection']:continue
            folder=stage2/'results'/tag/key
            assert (folder/'run.json').is_file(),key
            if not (folder/'checked.json').is_file()and i%10==0:
                subprocess.run([sys.executable,here/'ramcheck.py','3201','28500'],check=True,stdout=subprocess.DEVNULL)
            item=score(key,j,tag,folder);items[key]=item
            s=Counter(item['summary'])
            print(tag,key,*[s[k]for k in ['positive','geometry','complete','written','otherPage','unpaired','body']],flush=True)
            gc.collect();fitz.TOOLS.store_shrink(90)
        fix(lock.parent/(tag+'-'+phase+'.json'),dict(plan=sig(lock),method=tag,cases=items))
if __name__=='__main__':evaluate(sys.argv[2:],sys.argv[1])
