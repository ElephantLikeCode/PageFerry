"""Stage the cross-source confirmation on numbered, simulated selections.
There is no call to PageFerry or any other matcher. PF_LAB=.../proceedings.
No reader content or coordinates are included in the published result.
"""
from acl_fetch import sha,crc,base,read,here,pin,dump
from gold import DATA,compact,lines,join,at,boxes,points_in,rects
from pathlib import Path
from collections import Counter,defaultdict
import gc,sys,re,os,traceback,subprocess,hashlib,fitz
if os.name=='nt':
    import ctypes
    q=ctypes.windll.kernel32
    q.SetErrorMode(q.GetErrorMode()|2)
assert base==DATA==base.resolve()and not base.is_symlink()
def clean(path):
    with fitz.open(path)as src,fitz.open()as dst:
        if src.needs_pass:return None,'encrypted'
        if not 1<=len(src)<=140:return None,'length'
        if src.embfile_count():return None,'attached'
        if any(src.xref_get_key(src.pdf_catalog(),s)[0]!='null'for s in ['AA','Names/JavaScript']):return None,'active'
        if any(src.xref_get_key(p.xref,'AA')[0]!='null'for p in src):return None,'active'
        dst.insert_pdf(src,links=False,annots=False,widgets=False)
        dst.set_metadata({})
        raw=dst.tobytes(garbage=3,deflate=True,no_new_id=True)
        return raw,'ok'
def annotate(d,items):
    for seq,(info,quads)in enumerate(items,1):
        page=d[info['source']]
        k='case-%04d'%seq
        mark=page.add_highlight_annot(quads)
        mark.set_info(title='Reader',content=k)
        d.xref_set_key(mark.xref,'NM',fitz.get_pdf_str('paper-'+k))
        mark.update()
    data=d.tobytes(garbage=3,deflate=True,no_new_id=True)
    with fitz.open(stream=data,filetype='pdf')as test:
        seen=set()
        for page in test:
            ln=lines(page)
            for mark in page.annots():
                assert mark.type[1]=='Highlight'and mark.info['title']=='Reader'
                k=mark.info['content']
                assert k not in seen and re.fullmatch('case-[0-9]{4}',k)
                seen.add(k)
                item,qs=items[int(k[5:])-1]
                assert points_in(ln,rects(mark))==item['before']and item['source']==page.number
                got=[num for p in mark.vertices for num in p]
                expected=[num for quad in qs for p in quad for num in p]
                assert len(got)==len(expected)and max(abs(m-n)for m,n in zip(got,expected))<=.005
        assert len(seen)==len(items)
    return data
def key(*nums):
    return hashlib.sha256('/'.join(map(str,nums)).encode()).digest()
def flat_at(data,pts,which):
    if which==0:return compact(at(data,pts))
    return ''.join(compact(data[i][1][j][0])for i,j in pts if
        not(j==len(data[i][1])-1 and compact(data[i][1][j][0])=='-'))
def visible(data,pts):
    if not pts or any(not compact(at(data,[p]))for p in (pts[0],pts[-1])):return
    r=boxes(data,pts)
    if r and points_in(data,r)==pts:return [b.quad for b in r]
class Index:
    def __init__(self,doc):
        self.text=[lines(p)for p in doc]
        self.data=[join(t)for t in self.text]
        self.first=[]
        for (vals,chars)in self.data:
            where=[]
            for string,ix in vals:
                assert '\0'not in string
                start={}
                for n,i in enumerate(ix):start.setdefault(chars[i],n)
                where.append(start)
            self.first.append(where)
        self.pages=[[t[0][i][0]for t in self.data]for i in [0,1]]
        self.body=['\0'.join(pages)for pages in self.pages]
    def point(self,num,start,end,mode=0):
        choices,pts=self.data[num]
        t,ix=choices[mode]
        if start<0 or end>len(t)or start>=end:return
        if start and ix[start-1]==ix[start]or end<len(t)and ix[end-1]==ix[end]:return
        sel=[list(pt)for pt in pts[ix[start]:ix[end-1]+1]]
        qual=visible(self.text[num],sel)
        if not qual or flat_at(self.text[num],sel,mode)!=t[start:end]:return
        return sel,qual
    def unique(self,phrase,m):
        idx=self.body[m].find(phrase)
        if idx<0 or self.body[m].find(phrase,idx+1)>=0:return
        o=self.body[m].rfind('\0',0,idx)
        return self.body[m].count('\0',0,idx),idx-o-1
def find(A,B,k,pts,mode):
    l=A.first[k][mode].get(tuple(pts[0]))
    if l is None or l<32:return 'margin'
    quote=flat_at(A.text[k],pts,mode);end=l+len(quote)
    raw=A.pages[mode][k];term=raw[l-32:end+32]
    if not quote or len(term)!=64+len(quote)or not A.unique(term,mode):return 'source'
    first=A.point(k,l,end,mode)
    if not first or first[0]!=pts:return 'edge'
    dest=B.unique(term,mode)
    if not dest:return 'target'
    page,loc=dest;after=B.point(page,loc+32,loc+32+len(quote),mode)
    if not after:return 'bounds'
    return page,after[0]
def take(A,name):
    occupied=defaultdict(set)
    missing=Counter();chosen=[]
    n=len(A.text)
    for k in (range(n)if n<=12 else [round(j*(n-1)/11)for j in range(12)]):
        t=A.text[k]
        for arm in ['short','phrase','line','two','hyphen']:
            for j in sorted(range(len(t)),key=lambda m:key(name,k,arm,m)):
                row=t[j][1];length=len(row)
                seed=key(name,k,j,arm,'width')
                if not 3<=length<=260:continue
                if arm in ('short','phrase','line'):
                    m={'short':3+seed[0]%6,'phrase':14+seed[1]%16,'line':length}[arm]
                    if (arm=='line'and not 31<=length<=110) or length<m:continue
                    start=int.from_bytes(seed[2:5],'big')%(length-m+1)
                    pts=[[j,z]for z in range(start,start+m)]
                else:
                    if j+1>=len(t) or not 20<=length<=130:continue
                    size=len(t[j+1][1])
                    if not 20<=size<=130:continue
                    left=''.join(c for c,_ in row);right=''.join(c for c,_ in t[j+1][1])
                    pair=bool(re.search('[a-z]{2}[-‐]$',left) and re.match('^[a-z]{2}',right))
                    if (arm=='hyphen')!=pair or min(sum(c.isalpha()for c in z)for z in [left,right])<13:continue
                    pts=[[j,z]for z in range(length)]+[[j+1,z]for z in range(size)]
                if occupied[k].intersection(map(tuple,pts)):continue
                cut=flat_at(t,pts,0)
                if '\ufffd'in cut or len(cut)<len(pts)//2 or not any(c.isalnum()for c in cut):continue
                geom=visible(t,pts)
                if not geom:continue
                chosen.append((k,arm,pts,geom));occupied[k].update(map(tuple,pts))
                break
            else:missing[arm]+=1
    assert len(chosen)+sum(missing.values())==min(n,12)*5
    return chosen,occupied,missing
def local_changes(name,A,B,occupied):
    # Two exact, unique flanks. Use only a same-page compact span.
    pool=[]
    letters=lambda s:''.join(c for c in s if c.isalnum())
    for k,plain in enumerate(A.pages[0]):
        # Locate a disagreement after an exact block, then obtain the
        # two lengths from the first next unique exact anchor.
        i=64
        while i<len(plain)-64:
            t=plain[i-64:i]
            if A.unique(t,0)!=(k,i-64):i+=1;continue
            other=B.unique(t,0)
            if other is None:i+=1;continue
            p,h=other;other_text=B.pages[0][p];h+=64
            while i<len(plain)and h<len(other_text)and plain[i]==other_text[h]:i+=1;h+=1
            if i>=len(plain)-64:break
            if (A.unique(plain[i-64:i],0)==(k,i-64)and B.unique(plain[i-64:i],0)==(p,h-64)):
                for j in range(i+1,min(i+49,len(plain)-63)):
                    anchor=plain[j:j+64]
                    if A.unique(anchor,0)!=(k,j):continue
                    tgt=B.unique(anchor,0)
                    if not tgt or tgt[0]!=p or not 1<=tgt[1]-h<=48:continue
                    end=tgt[1]
                    if letters(plain[i:j])==letters(other_text[h:end]):break
                    if plain[j-1]==other_text[end-1]:break
                    old=A.point(k,i-20,j+20)
                    new=B.point(p,h-20,end+20)
                    if old and new:
                        pool.append((key(name,k,i,j),k,old,p,new[0]))
                    break
            i+=1
    count=0
    for _,k,(pts,geom),p,dst in sorted(pool):
        if occupied[k].intersection(map(tuple,pts)):continue
        occupied[k].update(map(tuple,pts))
        yield dict(kind='editorial',source=k,before=pts,stratum='change',literal=False,page=p,after=dst),geom
        count+=1
        if count==4:break
def prepare(k,files):
    old,o=clean(files[0]);new,v=clean(files[1])
    if (o,v)!=('ok','ok'):return dict(status='preflight',reasons=[o,v])
    with fitz.open(stream=old,filetype='pdf')as a,fitz.open(stream=new,filetype='pdf')as b:
        A=Index(a)
        picks,occupied,missing=take(A,k)
        B=Index(b)
        measures=[];flow=Counter()
        for page,arm,pts,geom in picks:
            slot=dict(source=page,before=pts,stratum=arm)
            result=find(A,B,page,pts,0)
            if isinstance(result,str):
                second=find(A,B,page,pts,1)
                if isinstance(second,str):
                    flow[result+'/'+second]+=1
                    slot.update(kind='unknown',page=None,after=[],literal=False)
                else:
                    slot.update(kind='joined',page=second[0],after=second[1],literal=False)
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
    assert sha(base/'selection.json')=='72f66f3bb8283ab361214faf1a458143bddbdb76d214c9a2fa027745db0711f5'
    receipt=read(base/'received.json')
    assert receipt['cohort']==sha(base/'selection.json') and set(receipt['entries'])==set(read(base/'selection.json')['choices'])
    proof=dict(code={f:sha(here/f)for f in ['acl_stage.py','acl-reference.md','gold.py','acl_fetch.py']},source=sha(base/'received.json'))
    pin(base/'reference.json',proof)
    answers={}
    for k,records in sorted(receipt['entries'].items()):
        dest=base/'prepared'/(k+'.json')
        if not dest.exists():
            if len(records)!=2 or any(z['status']!='ok'for z in records):pin(dest,dict(status='download'))
            else:
                paths=[base/'download'/k/('v'+str(i)+'.pdf')for i in (1,2)]
                assert [sha(p)for p in paths]==[z['sha256']for z in records]
                subprocess.run([sys.executable,here/'ramcheck.py','3300','24500'],check=True,stdout=subprocess.DEVNULL)
                try:tag=prepare(k,paths)
                except Exception as error:
                    tag=dict(status='preparation',reason=type(error).__name__,at=traceback.extract_tb(error.__traceback__)[-1].lineno)
                    print('setup issue',k,tag,flush=True)
                pin(dest,tag)
        x=answers[k]=read(dest)
        print(k,x['status'],x.get('kind',{}),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    ok={k:x for k,x in answers.items()if x['status']=='ok'and x['n']>x['kind'].get('unknown',0)}
    demo=min(ok,key=lambda k:sum(x['size']for x in receipt['entries'][k]))if ok else None
    pin(base/'inputs.json',dict(plan=sha(base/'reference.json'),books=answers,demo=demo))
    print('sealed',len(ok),demo,sha(base/'inputs.json'))
if __name__=='__main__':stage()
