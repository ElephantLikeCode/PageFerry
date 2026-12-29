"""Second interpretation of paragraph labels. Public annual selections only.
Post hoc sensitivity analysis. Never replaces a registered answer. The
first phase uses no predictions. Keep field numbers and range tokens,
not content or coordinates. Run from the experiment root after staging.
"""
from pathlib import Path
from collections import Counter, defaultdict
import json,re,hashlib,gc
import fitz
import acl_fetch
from acl_fetch import sha,here,read,pin
from cfr_census import xmlmap
from gold import compact,lines,join,points_in,boxes
folder=acl_fetch.base=here/'keys-check'
tag=re.compile(r'^((?:\([A-Za-z0-9]{1,6}\)){1,4})')
def body(s):return tag.sub('',s,count=1)
def token(p,x):
    return 'p'+str(1+p)+'-'+sha(json.dumps(x).encode('utf8'))[:16]
def anchor(k,s,t):
    return sha(('#'.join(('PF.annual.1',k,s,t))).encode('utf8'))[:16]
def pairs(vol,y,inputs):
    filename=here/'volumes'/('CFR-'+str(y)+'-title'+vol+'.xml')
    assert sha(filename)==inputs[filename.name]
    headers,paragraphs=xmlmap(filename)
    raw=[];inside=defaultdict(list);whole=defaultdict(list)
    for s,p,label in paragraphs:
        t=compact(label)
        if not s or not t:continue
        data=(s,p,t)
        raw.append(data)
        inside[s,body(t)].append(data)
        whole[body(t)].append(data)
    return headers,raw,inside,whole
def term(hit,p,t):
    raw,data,coords=hit[p]
    for text,ix in data:
        i=text.find(t)
        if i<0:continue
        if text.find(t,i+1)>=0:return
        return text,ix,i
class Wrapper:
    def __init__(self,pdf):
        self.raw=pdf;self.memo={}
    def __getitem__(self,p):
        if p not in self.memo:
            v=lines(self.raw[p])
            self.memo[p]=(v,*join(v))
        return self.memo[p]
def span(doc,p,v,i,j):
    tse,ix,start=v
    a=start+i;b=start+j
    if a<0 or a>=b or b>len(tse)or (a and ix[a-1]==ix[a])or(b<len(tse)and ix[b]==ix[b-1]):return
    raw,_,coords=doc[p]
    pts=[list(x)for x in coords[ix[a]:ix[b-1]+1]]
    if points_in(raw,boxes(raw,pts))==pts:return pts
def alternative(A,B,old,current,start,sl,before):
    _,p,a=old;_,q,b=current
    p-=start;q-=sl
    assert body(a)==body(b)and 0<=p<48
    if not 0<=q<48:return 'outside',''
    first=term(A,p,a);new=term(B,q,b)
    assert first
    if not new:return 'not-unique-on-page',''
    delta=len(b)-len(a)
    # Reconstruct both boundaries from the indexed source, without
    # seeking a second occurrence of a short quote in the target.
    text,ix,z=first
    _,_,coords=A[p]
    loc={pt:i for i,pt in enumerate(coords)}
    lo=loc[tuple(before[0])];hi=loc[tuple(before[-1])]
    arr=[i-z for i in range(z,z+len(a))if lo<=ix[i]<=hi]
    assert arr and arr==list(range(arr[0],arr[-1]+1))
    i=arr[0];j=arr[-1]+1
    assert span(A,p,first,i,j)==before
    if i<len(a)-len(body(a)):return 'includes-label',''
    i+=delta;j+=delta
    pts=span(B,q,new,i,j)
    if not pts:return 'ambiguous-geometry',''
    return 'different-label',token(q,pts)
def compare(windows,old,new,base,vol):
    H,L,P,F=old;J,U,Q,G=new
    rows=[]
    for k,meta in windows:
        home=base/'pairs'/k
        if meta['status']!='ok':continue
        assert sha(home/'truth.json')==meta['truth']
        md=read(home/'truth.json')
        sought={v['id']for v in md.values()}
        names={anchor(k,s,t):(s,p,t)for s,p,t in L if meta['source']<=p<meta['source']+48 and anchor(k,s,t)in sought}
        assert len(names)==len(sought)==len(md)
        files=[home/f for f in ['old.pdf','new.pdf']]
        assert [sha(f)for f in files]==meta['input']
        with fitz.open(files[0])as a,fitz.open(files[1])as b:
            A=Wrapper(a);B=Wrapper(b)
            for i,ref in sorted(md.items()):
                s,p,t=origin=names[ref['id']];u=body(t)
                assert p==ref['source']+meta['source']and s==ref['section']
                want=token(ref['page'],ref['after'])if ref['after']else''
                answer='';reason=''
                if len(u)<40:reason='short'
                elif want:
                    if len(H[s])!=1 or H[s]!=J.get(s):reason='subject'
                    elif len(P[s,u])!=1:reason='repeat-old'
                    elif not Q.get((s,u)):reason='missing'
                    elif len(Q[s,u])!=1:reason='repeat-new'
                    else:
                        peer=Q[s,u][0]
                        if peer[2]==t:reason='identical'
                        else:
                            reason,answer=alternative(A,B,origin,peer,meta['source'],meta['target'],ref['before'])
                elif len(F[u])!=1:reason='repeat-old'
                elif not G.get(u):reason='missing'
                elif len(G[u])!=1:reason='repeat-new'
                else:
                    peer=G[u][0]
                    reason,answer=alternative(A,B,origin,peer,meta['source'],meta['target'],ref['before'])
                    if answer:reason='outside-key'
                rows.append([k+'/'+i,ref['stratum'],ref['kind'],reason,want,answer])
            del A,B
        fitz.TOOLS.store_shrink(75)
    return rows
def main():
    plan={k:sha(here/k/'registration.json')for k in ['annual','checked','follow']}
    key=pin(folder/'plan.json',dict(script=sha(Path(__file__)),locks=plan,rule='strip-designator-once-min40-exact-body-unique'))
    for k in plan:
        base=here/k
        reg=read(base/'registration.json')
        assert sha(base/'combined.json')==reg['prep']and sha(base/'selection.json')==reg['registration']
        cfg=read(base/'selection.json')
        windows=read(base/'combined.json')['books']
        allrows=[]
        for vol,inputs in sorted(cfg['inputs'].items()):
            chosen=[(code,s)for code,s in sorted(windows.items())if s['volume']==vol]
            if not chosen:continue
            rows=compare(chosen,pairs(vol,2024,inputs),pairs(vol,2025,inputs),base,vol)
            allrows+=rows
            print(k,vol,len(rows),Counter(a[3]for a in rows),'alternate',[(a[0],a[3],a[-1])for a in rows if a[-1]][:5],flush=True)
            gc.collect()
        print(pin(folder/(k+'.json'),dict(plan=key,rows=sorted(allrows))),len(allrows),flush=True)
if __name__=='__main__':main()
