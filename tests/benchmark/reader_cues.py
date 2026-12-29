"""Read the two public PDF streams, never the predictions. Optional local
text cache is limited to this ignored work folder. Do not redistribute."""
from reader_sample import *
import difflib,math,gc,sys
from collections import defaultdict
def pages(doc):
    result=[]
    for j,page in enumerate(doc):
        t=lines(page)
        chars=[];gaps=[];shown=''
        for ln,(_,run)in enumerate(t):
            prev=None
            for c,b in run:
                gap=not prev or b[0]-prev[2]>.126*(b[3]-b[1])
                gaps.append(gap)
                chars.append(c)
                prev=b
        x=[];index=[]
        for k,v in enumerate(chars):
            for n in compact(v).lower():
                if n.isalnum():
                    index.append(k);x.append(n)
        result.append(dict(chars=chars,space=gaps,key=''.join(x),idx=index))
    return result
def coords(t):
    return [[i,j]for i,(_,l)in enumerate(t)for j,b in enumerate(l)]
def spanview(view,i,j,k=45):
    ch=view['chars'];gap=view['space']
    l=max(0,i-k);h=min(len(ch),j+k);result=''
    for u in range(l,h):
        if gap[u]:result+=' '
        if i==u:result+='['
        if j==u:result+=']'
        result+=ch[u]
    if i==h:result+='['
    if j==h:result+=']'
    return result.strip()
def project(src,start,stop,b,w):
    # Calculate boundaries in one compact NFKC stream per page.
    def norm(c):
        v=compact(c).lower()
        return v.replace('‐','-')
    ra='';rb='';ain=[];bin=[]
    for g in range(max(0,start-119),min(stop+119,len(src['chars']))):
        x=norm(src['chars'][g]);ain.extend([g]*len(x));ra+=x
    for g in range(max(0,w-185),min(len(b['chars']),w+stop-start+185)):
        x=norm(b['chars'][g]);bin.extend([g]*len(x));rb+=x
    lo=sum(int(x<start)for x in ain);hi=sum(int(x<stop)for x in ain)
    if lo==hi or not rb:return 0,0,0
    a=difflib.SequenceMatcher(a=ra,b=rb,autojunk=False)
    s=0
    def lift(i,side):
        candidates=[]
        for t,x,y,u,v in a.get_opcodes():
            if x<=i<=y:
                if t=='equal':candidates.append((3,u+i-x))
                elif t=='insert':candidates.append((4,v if side=='left'else u))
                elif x==i or y==i:candidates.append((2,u if x==i else v))
                else:candidates.append((1,u if side=='left'else v))
        return max(candidates)[1]
    L=lift(lo,'left');R=lift(hi,'right')
    for i,j,size in a.get_matching_blocks():
        if size>=4:s+=size*(1.3 if (i<hi+25 and i+size>lo-25)else .85)
    left=bin[L]if L<len(bin)else bin[-1]+1
    right=bin[R-1]+1 if R>0 else bin[0]
    return (s/max(len(ra),1),left,max(right,left))
def locate(a,start,stop,db):
    k=sum(int(u<start)for u in a['idx']);end=sum(int(u<stop)for u in a['idx'])
    idx=defaultdict(Counter)
    for z in range(max(0,k-175),min(len(a['key'])-9,end+175),6):
        needle=a['key'][z:z+10]
        for p,b in enumerate(db):
            x=b['key'].find(needle)
            ct=0
            while x!=-1 and ct<4:
                raw=b['idx'][x]+start-a['idx'][z]
                idx[p][raw//35]+=2 if k-50<=z<=end+50 else 1
                ct+=1;x=b['key'].find(needle,x+1)
    cand=[]
    for p,items in idx.items():
        for u,n in items.most_common(5):
            cand.append((n+.4*items[u-1]+.4*items[u+1],p,u*35+17))
    tried={}
    for n,p,u in sorted(cand,reverse=True)[:10]:
        if n<1.5 and len(tried)>3:continue
        sc,l,r=project(a,start,stop,db[p],u)
        if sc and l<=r:
            code=(p,l,r)
            tried[code]=max(tried.get(code,0),sc)
    return [list(c)+[round(s,3)]for c,s in sorted(tried.items(),key=lambda x:-x[1])[:4]]
def prepare():
    # Page streams remain local. No cross-folder file discovery.
    docs=lock();people=list(sample(docs))
    folder=paths('read-only-cues');folder.mkdir(exist_ok=True)
    for name in docs:
        d=pairs/name
        with fitz.open(d/'old.pdf')as old,fitz.open(d/'new.pdf')as fresh:
            A,B=pages(old),pages(fresh)
            cues={}
            for i,rd,k,q in people:
                if rd!=d:continue
                source=q['source'];t=lines(old[source])
                glyph=coords(t);l,r=glyph.index(q['before'][0]),glyph.index(q['before'][-1])+1
                row=dict(start=l,stop=r,page=source,continuous=glyph[l:r]==q['before'],opts=locate(A[source],l,r,B))
                cues[i]=row
            dump(folder/(name+'.json'),dict(old=A,new=B,cues=cues))
            print(name,len(cues),sum(1 for v in cues.values()if v['opts']),flush=True)
        del A,B
        gc.collect();fitz.TOOLS.store_shrink(92)
if __name__=='__main__':prepare()
