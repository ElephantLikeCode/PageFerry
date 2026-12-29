"""Native PDF adjudication. No mark author, message or glyph coordinates saved."""
from copy_stage import *
from direct_original import vis
from native_score import structure
from gold import Book,at,compact

def fingerprint(p):
    pm=p.get_pixmap(matrix=fitz.Matrix(2,2),annots=False)
    return (tuple(p.rect),tuple(p.mediabox),tuple(p.cropbox),p.rotation,sha(base_text(p).encode()),pm.width,pm.height,sha(pm.samples))
def concordance(a,b):
    with stripped(a)as clean:x=[fingerprint(p)for p in clean]
    with stripped(b)as clean:y=[fingerprint(p)for p in clean]
    return {i:y.index(k)for i,k in enumerate(x)if x.count(k)==1 and y.count(k)==1 and len(compact(base_text(a[i])))>=40}
def visible(items,doc):
    out={}
    refs=set(x['xref']for x in items)
    for p in doc:
        for a in p.annots():
            if a.xref not in refs:continue
            try:
                if (a.rect.width*a.rect.height)>800000 or max(a.rect.width,a.rect.height)>2600:continue
                if doc.xref_get_key(a.xref,'AP')[0]=='null':continue
                pm=a.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=True)
                if not any(pm.samples[3::4]):continue
                out[a.xref]=str((pm.x,pm.y,pm.width,pm.height,sha(pm.samples)))
            except (RuntimeError,ValueError,TypeError,OverflowError):continue
    return out
def context(a,b,x,v):
    if not v:return
    p=x['page']
    value=compact(at(a.text[p],v))
    if len(value)<12:return
    src=a.anchor(value);dst=b.anchor(value)
    if not isinstance(src,dict)or not isinstance(dst,dict):return
    if src['page']!=p or v!=tuple(tuple(z)for z in src['pts']):return
    def near(doc,h):
        seq=doc.sheets[h['page']][0][0][0]
        i=seq.find(value)
        if i<0:return
        return (seq[max(0,i-24):i],seq[i+len(value):i+len(value)+24])
    piece=near(a,src)
    if not piece or piece!=near(b,dst)or sum(map(len,piece))<16:return
    if compact(at(b.text[dst['page']],dst['pts']))!=value:return
    return dst['page'],tuple(tuple(z)for z in dst['pts'])
class Key:
    def __init__(self,source,target,info):
        old=scan(source);assert len(old)==info['n']and not scan(target)
        seq=info.get('seq');dupes=[];self.body={};self.letters={};self.target=target
        pts=vis(source,old)
        if seq:
            page={p:seq.index(p)for p in range(len(source))if seq.count(p)==1}
            dupes=[j for j,p in enumerate(seq)if p!=None and seq.count(p)>1]
        else:
            page=concordance(source,target)
            a,b=Book(source),Book(target)
        known=[];added=Counter();dropped=[];doubled=[];unverified=[]
        for x in old:
            p=x['page'];ref=x['xref'];loc=x.copy()
            if p in page:
                loc['page']=page[p]
                self.body[ref]=loc
                if pts.get(ref):self.letters[ref]=(page[p],pts[ref])
            elif seq:
                (doubled if p in seq else dropped).append(x)
                continue
            else:
                dst=context(a,b,x,pts.get(ref))
                if dst:
                    self.letters[ref]=dst
                    added[role(loc)]+=1
                else:
                    unverified.append(x)
                    continue
            known.append(loc)
        self.before=known;self.visual=visible(self.body.values(),source)
        self.duplicates=dupes
        self.stat=dict(n=len(old),cited=not bool(seq),known=group(known),geometry=group(self.body.values()),added=dict(added),
            all=group(old),unknown=group(unverified),drop=group(dropped),double=group(doubled),appearance=len(self.visual))
        assert len(known)+len(dropped)+len(doubled)+len(unverified)==len(old)
        assert len(self.body)+sum(added.values())==len(known)
    def results(self,out):
        q=self.target
        clean=not out
        post=[]if clean else scan(out)
        strict=match(self.body.values(),post,'strict',0)
        geo=match(self.body.values(),post,'geometry',0)
        lf=match(self.body.values(),post,'lf',0)
        assert len(strict)<=len(lf)<=len(geo)
        v=vis(q,[x for x in post if x['page']<len(q)])
        u=visible(post,out)if out else{}
        variants={}
        def replaced(x,mask,visual=False):
            loc=x.copy()
            n=x['xref']
            if visual:
                loc['author']=json.dumps([x['author'],mask[n]])
            else:
                j,key=mask[n]
                loc['page']=j
                loc['pts']=[[1e8+variants.setdefault(key,len(variants))]]
            return loc
        shown=match([replaced(x,self.visual,True)for x in self.body.values()if x['xref']in self.visual],
            [replaced(x,u,True)for x in post if x['xref']in u],'strict',0)
        # Use the same assignment objective as authentic.match, with a
        # relaxed edge when a correct page has exactly the same glyphs.
        # The geometry-only indicator remains independent.
        keys=[replaced(x,self.letters)if x['xref']in self.letters else x for x in self.before]
        outkeys=[replaced(x,{x['xref']:(x['page'],v[x['xref']])})if x['xref']in v else x for x in post]
        glyph=match(keys,outkeys,'strict',0)
        joint=union_match(list(self.before),post,self.body,self.letters,v)
        assert len(joint)>=max(len(strict),len(glyph))and len(joint)<=min(len(post),len(self.before))
        assert len(shown)<=len(strict)
        dupes=[x for x in post if x['page']in self.duplicates]
        assert len(dupes)+len(joint)<=len(post)
        after=None
        if out:
            with stripped(q)as unmarked,stripped(out)as restored:after=structure(unmarked,restored)
        return dict(restored=after,written=not clean,provided=len(post),providedBy=group(post),strict=group(strict),lf=group(lf),geometry=group(geo),
                    visible=group(shown),glyph=group(glyph),accept=group(joint),copied=group(dupes),
                    other=len(post)-len(joint)-len(dupes),integrity=structure(q,out)if out else None)
from authentic import best
from native_score import same
from functools import lru_cache
def union_match(old,new,body,quotes,pts):
    s={x['xref']:x for x in old};d={x['xref']:x for x in new}
    a=defaultdict(list);b=defaultdict(list)
    for x in old:a[x['parent']].append(x['xref'])
    for x in new:b[x['parent']].append(x['xref'])
    @lru_cache(None)
    def solve(i,j):
        scores={};choices={}
        for p in a[i]:
            x=s[p]
            for r in b[j]:
                y=d[r]
                if (x['kind'],role(x),x['msg'],x['author'])!=(y['kind'],role(y),y['msg'],y['author']):continue
                m=p in body and body[p]['page']==y['page']and (role(x)=='Reply'or same(x['pts'],y['pts']))
                n=p in quotes and quotes[p]==(y['page'],pts.get(r))
                if not(m or n):continue
                result=(p,)+solve(p,r)
                choices[p,r]=result;scores[p,r]=len(result)
        return tuple(z for edge in best(a[i],b[j],scores)for z in choices[edge])
    return [s[r]for r in solve(0,0)]
