"""Previously filtered out selections. Rank witnesses for annotation of
the key only. Never use the transfer algorithms to create reference positions."""
import qasper_get as qa
from qasper_build import select
from gold import *
from run import DATA,read,save
from difflib import SequenceMatcher
out=DATA/'hard'
def choices(book,t):
    options={}
    for page,(indices,glyphs) in enumerate(book.sheets):
        for raw,loc in indices:
            i=raw.find(t)
            while i>=0:
                j=i+len(t)
                if (not i or loc[i-1]!=loc[i])and (j==len(loc)or loc[j]!=loc[j-1]):
                    beg=loc[i];end=loc[j-1]+1
                    options[(page,beg,end)]=dict(page=page,pts=[list(p)for p in glyphs[beg:end]],l=beg,r=end)
                i=raw.find(t,i+1)
    return list(options.values())
def view(book,x,n=46):
    k=x['page'];l=x['l'];r=x['r']
    pts=book.sheets[k][1]
    snippet=lambda a,b:at(book.text[k],pts[max(0,a):b])
    return snippet(l-n,l),snippet(l,r),snippet(r,r+n)
def hint(book,x,width=32,maxlen=48):
    l,t,r=view(book,x,width)
    if len(t)>maxlen:t=t[:maxlen//2]+'…'+t[-maxlen//2:]
    return str(x['page']+1)+' '+l+'['+t+']'+r
def similarity(A,x,B,y):
    l,t,r=view(A,x,55)
    L,T,R=view(B,y,55)
    def ratio(a,b):return SequenceMatcher(a=a.lower(),b=b.lower(),autojunk=False).ratio()
    return ratio(l,L)+ratio(r,R)
def chain(A,x,B):
    l,t,r=view(A,x,90)
    src=l+t+r
    top=[]
    for page,(indexes,pts)in enumerate(B.sheets):
        dst=at(B.text[page],pts)
        if not dst:continue
        seq=SequenceMatcher(a=src.lower(),b=dst.lower(),autojunk=False)
        if len(src.lower())!=len(src)or len(dst.lower())!=len(dst):seq=SequenceMatcher(a=src,b=dst,autojunk=False)
        blocks=[b for b in seq.get_matching_blocks()if b.size>=4]
        def point(i,end):
            score=[]
            for b in blocks:
                j=min(b.size,max(0,i-b.a))
                d=abs(b.a+j-i)
                prefer=(b.a<i<=b.a+b.size if end else b.a<=i<b.a+b.size)
                score.append((d,not prefer,-b.size,j+b.b))
            return min(score)[-1]
        if not blocks:continue
        begin=point(len(l),False);end=point(len(l+t),True)
        if end<=begin:continue
        y=dict(page=page,l=begin,r=end,pts=[list(w)for w in pts[begin:end]])
        sc=sum(b.size for b in blocks)
        top.append((sc,y))
    return [y for sc,y in sorted(top,key=lambda v:-v[0])[:4]]
def lookup():
    out.mkdir(exist_ok=True)
    metas={}
    for i,(k,article)in enumerate(qa.chosen().items()):
        key='qa%02d'%i
        meta=read(pairs/key/'lock.json')
        if meta['split']!='qarevised':continue
        assert meta['original']==[sha(qa.file(k,v))for v in ['v1','']]
        acts,bad,totals=select(article)
        with fitz.open(qa.file(k,'v1'))as a,fitz.open(qa.file(k,''))as b:
            A=Book(a);B=Book(b)
            for t,kind in sorted(acts.items(),key=lambda kv:order(kv[0])):
                src=choices(A,t)
                if not src:continue
                dst=choices(B,t)
                if len(src)==1 and len(dst)==1:continue
                tag='H%02d'%(len(metas)+1)
                item=dict(pair=key,kind=kind,source_n=len(src),target_n=len(dst),text_id=order(t))
                src=sorted(src,key=lambda v:order('pick/'+key+'/'+t+str((v['page'],v['l'],v['r']))))
                x=next((o for o in src if A.check(o)),None)
                metas[tag]=item
                if not x:print(tag,'no source');continue
                if dst:dst.sort(key=lambda y:-similarity(A,x,B,y))
                else:dst=chain(A,x,B)
                item.update(x=x,options=dst,ok=[B.check(y)for y in dst])
                print(tag,key,len(src),item['target_n'],hint(A,x))
                for j,y in enumerate(dst[:3]):print(' ',j,'+'if B.check(y)else '-',hint(B,y))
    print('n',len(metas))
    assert len(metas)==41
    save(out/'picks.json',metas)
if __name__=='__main__':lookup()
