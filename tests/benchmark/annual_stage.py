"""Public annual editions. Use PF_LAB=local/round05/annual. All registered
strata depend on GPO XML, glyphs and hashes before any matcher is run."""
from pathlib import Path
import sys,os,statistics,hashlib,gc,subprocess,re,time
from collections import Counter,defaultdict
import acl_fetch
from acl_fetch import read,pin,sha,here
base=acl_fetch.base=here/'annual'
assert base==Path(os.environ['PF_LAB']).resolve()
from cfr_census import pdfmap,xmlmap,root
from acl_stage import Index,compact,flat_at,annotate,lines,fitz
from gold import at
books=['36-vol1','14-vol2','37-vol1','49-vol1']
width=48
quota={'different':14,'near-change':10,'recurring':12,'short':14,'digits':10,'phrase':14,'multi':14,'unpaired':8}
def key(*nums):return hashlib.sha256(('#'.join(map(str,nums))).encode('utf8')).digest()
def filename(vol,y,ext):
    assert vol in books
    return root/f'CFR-{y}-title{vol}.{ext}'
def packet(vol):
    return [filename(vol,y,e)for y in (2024,2025)for e in ['pdf','xml']]
def install():
    file=base/'selection.json'
    src={i:{x.name:sha(x)if x.is_file()else None for x in packet(i)}for i in books}
    assert not (base/'registration.json').is_file()or file.exists()
    record=dict(inputs=src,window=width,quota=quota,code={f:sha(here/f) for f in
      ('annual_stage.py','volumes.md','cfr_census.py','cfr_source.py','acl_stage.py','gold.py')})
    freeze=pin(file,record)
    print('XML survey',freeze,flush=True);return freeze
def paragraph(s):
    return compact(s)
def measure(vol,y):
    file=filename(vol,y,'xml')
    sections,paras=xmlmap(file)
    heads={n:compact(v[0])for n,v in sections.items()if len(v)==1 and v[0].strip()}
    reserved={n for n,v in sections.items()if len(v)==1 and not v[0].strip()}-{s for s,p,t in paras}
    packed=defaultdict(list);period=defaultdict(list)
    for s,p,txt in paras:
        if not p or not s or s not in heads:continue
        t=paragraph(txt);packed[s,t].append((s,p,txt))
        tag=re.match(r'^((?:\([a-zA-Z0-9]{1,6}\)){1,4})',t)
        if tag:period[s,tag[1]].append((s,p,txt))
    with fitz.open(file.with_suffix('.pdf'))as doc:
        assert not doc.needs_pass and doc.embfile_count()==0
        pg=pdfmap(doc)
        order=Counter(v-i for i,v in pg.items())
        normal,top=order.most_common(1)[0]
        assert top>.9*len(pg)
        bound={k:i for k,i in pg.items()if i-k==normal}
        stat={'physical':len(doc),'ordinals':len(pg),'mapped':len(bound),'offset':normal,'sections':len(sections),'paragraphs':len(paras)}
    return heads,packed,period,reserved,set(sections),bound,stat
def change(a,b):
    # One bounded edit between two matching ends. Require complete
    # agreement away from that interval including the printed designator.
    n=0
    while n<min(len(a),len(b))and a[n]==b[n]:n+=1
    i=len(a);j=len(b)
    while min(i,j)>n and a[i-1]==b[j-1]:i-=1;j-=1
    if n<12 or len(a)-i<12 or max(i-n,j-n)>110 or n+len(a)-i<max(45,.55*max(len(a),len(b))):return
    if i==n and j==n:return
    return n,i,j
def candidates(left,right):
    H,P,M,_,_,_,_=left
    J,Q,N,R,names,other,details=right
    elsewhere=Counter(t for (s,t),v in P.items()if len(v)==1)
    outcome=Counter();rows=[];same=[];loss=[];repeat=[]
    for (s,t),items in sorted(P.items()):
        if len(items)!=1:
            outcome['notUniqueSource']+=len(items);continue
        _,p,a=items[0]
        if s not in J or H[s]!=J[s] or (s,t)not in Q:loss.append(p)
        if (s,t)in Q and len(Q[s,t])==1 and s in J and H[s]==J[s]:
            _,q,b=Q[s,t][0]
            same.append((p,q))
            if len(t)<46 or len(t)>1150:
                outcome['size']+=1;continue
            if elsewhere[t]>1:repeat.append(p)
            rows.append((s,a,b,p,q,'recurring'if elsewhere[t]>1 else'stable',None))
        elif s not in names or s in R:
            if len(t)<46 or len(t)>1150:outcome['size']+=1;continue
            rows.append((s,a,None,p,None,'unpaired',None))
        else:
            tag=re.match(r'^((?:\([a-zA-Z0-9]{1,6}\)){1,4})',t)
            if s not in J or H[s]!=J[s]:outcome['title']+=1;continue
            if not tag or len(M.get((s,tag[1]),[]))!=1 or len(N.get((s,tag[1]),[]))!=1:
                outcome['designator']+=1;continue
            _,q,b=N[s,tag[1]][0];u=paragraph(b)
            cut=change(t,u)
            if not cut or len(Q[s,u])!=1:outcome['change']+=1;continue
            rows.append((s,a,b,p,q,'edit',cut))
    return outcome,rows,same,loss,repeat
def windows(left,right,work):
    _,_,same,loss,repeat=work
    x,y=left[-2],right[-2]
    points=[]
    for begin in range(5,max(x)-width+2):
        end=begin+width
        if begin not in x or end-1 not in x or x[end-1]-x[begin]!=width-1:continue
        offsets=[q-p for p,q in same if begin<=p<end]
        if len(offsets)<10:continue
        shift=int(statistics.median(offsets))
        dest=begin+shift;stop=dest+width
        if dest not in y or stop-1 not in y or y[stop-1]-y[dest]!=width-1:continue
        points.append((begin,dest,sum(begin<=z<end for z in loss),sum(begin<=z<end for z in repeat)))
    out=[]
    for kind in range(3):
        ok=[t for t in points if all(abs(t[0]-i)>=width and abs(t[1]-j)>=width for i,j,_,_ in out)]
        if not ok:break
        if kind==0:s=min(ok,key=lambda t:(abs(t[0]-int(max(x)/5)),t[0]))
        else:s=max(ok,key=lambda t:(t[1+kind],-t[0]))
        out.append(s)
    return out
def cutbook(pub,year,ordinals,start):
    with fitz.open(filename(pub,year,'pdf'))as doc,fitz.open()as local:
        ix=ordinals[start]
        assert ordinals[start+width-1]==ix+width-1
        local.insert_pdf(doc,from_page=ix,to_page=ix+width-1,links=False,annots=False,widgets=False)
        local.set_metadata({})
        assert len(local)==width and local.get_sigflags()<1
        assert not any(list(p.annots())or list(p.widgets())for p in local)
        assert local.embfile_count()==0
        raw=local.tobytes(garbage=3,deflate=True,no_new_id=True)
    return raw
def position(obj,p,xml):
    # Count paragraph occurrences on exactly the printed page specified
    # by the publisher. Never use nearest-page lookup.
    term=paragraph(xml)
    for mode in [0,1]:
        t=obj.pages[mode][p]
        i=t.find(term)
        if i<0:continue
        if t.find(term,i+1)>=0:return
        return p,i,mode
def units(txt):
    pairs=[];n=0
    for w in re.findall(r'\S+',txt):
        a=compact(w)
        if not a:continue
        pairs.append((n,n+len(a),a))
        n+=len(a)
    assert n==len(paragraph(txt))
    return pairs
def category(a,b,cut,kind,seq):
    if kind=='edit':
        k,l,r=cut
        # Include eight characters either side even for insertions. For
        # the other arm require no intersection with the edit itself.
        if seq[0]%2:
            if k>=34:return ('near-change',k-28,k-4,k-28,k-4)
            if len(a)-l>=34:return ('near-change',l+4,l+28,r+4,r+28)
        return ('different',k-8,l+8,k-8,r+8)
    # Page-spanning low-information choices are deferred here.
    if kind in ('recurring','unpaired'):
        i=min(15,len(a)//5);n=min(len(a)-i,42)
        return kind,i,i+n,i,i+n
def choices(raw,tokens,seq,B):
    if len(tokens)<6:return []
    pick=[]
    for a,b,w in sorted(tokens[1:],key=lambda z:key(seq,z[0])):
        if re.fullmatch(r'[a-zA-Z]{4,12}',w) and B.body[1].count(w)>=3:
            pick.append(('short',a,b,a,b));break
    nums=list(re.finditer(r'(?<![0-9])[0-9]{1,5}(?![0-9])',raw))
    if nums:
        x,y=nums[seq[2]%len(nums)].span()
        pick.append(('digits',x,y,x,y))
    i=1+seq[3]%max(1,len(tokens)-6);j=min(i+6,len(tokens))
    u,v=tokens[i][0],tokens[j-1][1]
    if v-u>=16:pick.append(('phrase',u,v,u,v))
    if len(raw)>=92:
        u=tokens[1][0];v=max((n for k,n,w in tokens if n<=u+126),default=u)
        if v-u>=70:pick.append(('multi',u,v,u,v))
    return pick
def make(tag,vol,ix,w,left,right,work):
    begin,dest,_,_=w;old=cutbook(vol,2024,left[-2],begin);new=cutbook(vol,2025,right[-2],dest)
    oldread=fitz.open(stream=old,filetype='pdf');newread=fitz.open(stream=new,filetype='pdf')
    A=Index(oldread);B=Index(newread);reject=Counter();info=Counter()
    rr=defaultdict(list);ready=0
    for s,a,b,p,q,kind,cut in work[1]:
        if not begin<=p<begin+width:continue
        info[kind]+=1
        if q and not dest<=q<dest+width:reject['outside']+=1;continue
        oldhit=position(A,p-begin,a)
        if not oldhit:reject['old']+=1;continue
        newhit=position(B,q-dest,b)if b else None
        if b and not newhit:reject['new']+=1;continue
        raw=paragraph(a)
        seq=key('PF.annual.1',tag,s,raw)
        if kind=='stable':options=choices(raw,units(a),seq,B)
        else:
            if kind=='edit':piece=category(raw,paragraph(b),cut,kind,seq)
            else:piece=category(raw,None,None,kind,seq)
            options=[piece]
        if not options:reject['length']+=1;continue
        ready+=1
        for arm,h,i,j,k in options:
            rr[arm].append((seq,oldhit,newhit,h,i,j,k,s,raw,paragraph(b)if b else''))
    def find(obj,z,i,j,term):
        pg,loc,mode=z
        v=obj.point(pg,loc+i,loc+j,mode)
        if not v:return
        pts,quads=v
        assert flat_at(obj.text[pg],pts,mode)==term[i:j]
        return pts,quads
    marked=[];taken=set();seen=set();pages=Counter();counts=Counter();skips=Counter()
    def select(arm,item):
        seq,loc,eq,i,j,u,v,s,old,latest=item
        oldpg=loc[0]
        if seq in taken or pages[oldpg]>=7 or len(marked)>=96 or (arm,seq)in seen:return
        seen.add((arm,seq))
        raw=find(A,loc,i,j,old)
        if not raw:skips['old']+=1;return
        before,quads=raw
        if arm=='multi'and len(quads)<2:skips['oneLine']+=1;return
        pos=None;after=[]
        if eq:
            check=find(B,eq,u,v,latest)
            if not check:skips['new']+=1;return
            pos=eq[0];after=check[0]
            if arm!='different':assert old[i:j]==latest[u:v]
        kind='unknown'if not eq else'editorial'if arm=='different'else'printed'
        z=dict(source=oldpg,before=before,page=pos,after=after,
          literal=bool(eq)and compact(at(A.text[oldpg],before))==compact(at(B.text[pos],after)),
          kind=kind,stratum=arm,section=s,hits=B.body[1].count(old[i:j]),id=seq.hex()[:16])
        marked.append((z,quads));taken.add(seq);counts[arm]+=1;pages[oldpg]+=1
    for arm,cap in quota.items():
        for item in sorted(rr[arm]):
            if counts[arm]>=cap:break
            select(arm,item)
    for _,arm,item in sorted((key(arm,t[0]),arm,t) for arm in rr for t in rr[arm]):
        if len(marked)==96:break
        select(arm,item)
    marked.sort(key=lambda t:(t[0]['source'],t[0]['before'][0]))
    summary=dict(label=tag,volume=vol,panel=ix,source=begin,target=dest,scarcity=w[2:],eligible=dict(info),discard=dict(reject),
        quotas=dict(counts),options={k:len(v)for k,v in rr.items()},geom=dict(skips),available=ready,unselected=ready-len(marked))
    assert sum(info.values())==ready+sum(reject.values())
    if not marked:return dict(status='empty',**summary)
    ann=annotate(oldread,marked)
    folder=base/'pairs'/tag
    inputs=[pin(folder/'old.pdf',ann),pin(folder/'new.pdf',new)]
    with fitz.open(stream=ann,filetype='pdf')as reopen:
        assert [lines(p)for p in reopen]==A.text and reopen.get_sigflags()<1
    slots={'case-%04d'%n:v for n,(v,z) in enumerate(marked,1)}
    assert len(set((v['source'],tuple(v['before'][0]),tuple(v['before'][-1]))for v in slots.values()))==len(marked)
    assert all(0<=p<len(A.pages[0])for p in pages)
    gold=pin(folder/'truth.json',slots);kinds=dict(Counter(t['kind']for t in slots.values()))
    lock=dict(n=len(slots),input_sha256=inputs,gold=gold,group='edition',personal=False,split='hold',original=[sha(z) for z in packet(vol)],kind=kinds)
    oldread.close();newread.close()
    return dict(status='ok',n=len(marked),kind=kinds,input=inputs,truth=gold,lock=pin(folder/'lock.json',lock),**summary)
def stage():
    freeze=install()
    roll={};spans={}
    for i,vol in enumerate(books):
        if not all(f.exists()for f in packet(vol)):
            spans[vol]={'unavailable':True};continue
        left,right=[measure(vol,y)for y in (2024,2025)]
        work=candidates(left,right)
        panels=windows(left,right,work)
        spans[vol]=dict(source=left[-1],target=right[-1],panels=panels,omitted=dict(work[0]),records=len(work[1]))
        print(vol,spans[vol],flush=True)
        for j,w in enumerate(panels):
            name=f'cc{i}{j}'
            status=base/'prepared'/(name+'.json')
            if not status.is_file():
                entry=make(name,vol,j,w,left,right,work)
                pin(status,entry)
            entry=roll[name]=read(status)
            print(name,entry['status'],entry['quotas'],entry['discard'],flush=True)
            gc.collect();fitz.TOOLS.store_shrink(85)
    plan=pin(base/'reference.json',dict(books=spans,source=freeze))
    print('annual',len(roll),pin(base/'combined.json',dict(plan=plan,books=roll)),flush=True)
if __name__=='__main__':stage()
