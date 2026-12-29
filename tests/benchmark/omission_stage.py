"""Mine lost quotations and nearby positive controls on preexisting arXivEdits
PDF versions. Selection and scoring are separate processes.
"""
import re,os,sys,subprocess,gc
from pathlib import Path
from collections import Counter
from fetch import sample,order,source
from gold import sha,read,dump,Book,compact,boxes,fitz,DATA
from reader_marks import old_copy,write_pair
lab=DATA.parent
here=Path(__file__).resolve().parent
assert DATA.name=='omission'and lab==Path(os.environ.get('PF_FIRST','local/round05')).resolve()
def keep(p,v):
    assert not p.is_symlink()and p.resolve().is_relative_to(DATA)
    if p.exists():assert read(p)==v,p.name
    else:dump(p,v)
def canon(t):return ''.join(t.split()).lower()
def seq(s):return tuple(map(int,s.rsplit('-',2)[1:]))
def match(d):
    a,b=d['1'],d['2']
    src=sorted(a,key=seq)
    dst=sorted(b,key=seq)
    skip=set(d['skipped_alignment_indices'])
    links=[(x,y)for x,y in d['alignment']if x in a and y in b]
    C=Counter(x for x,y in links);D=Counter(y for x,y in links)
    one={x:y for x,y in links if C[x]==D[y]==1 and x not in skip and y not in skip}
    where={y:i for i,y in enumerate(dst)}
    text=''.join(canon(y)for y in b.values())
    for i,x in enumerate(src):
        if x in skip or x in C:continue
        t=a[x]
        if sum(c.isalnum()for c in t)<24 or re.search(r'\[(?:MATH|CITATION|REF|EQUATION)\]',t)or canon(t)in text:continue
        j=i-1
        while j>=0 and src[j]not in C and src[j]not in skip:j-=1
        k=i+1
        while k<len(src)and src[k]not in C and src[k]not in skip:k+=1
        if j<0 or k==len(src)or src[j]not in one or src[k]not in one:continue
        if where[one[src[k]]]!=where[one[src[j]]]+1:continue
        yield (x,src[j],one[src[j]],src[k],one[src[k]])
def choose():
    DATA.mkdir(exist_ok=True)
    files=[lab/'arXivEdits/data/sentence_alignment'/(tag+'.json')for tag in ('test','dev')]
    summary={};all_items={}
    for prefix,start,p in [('test',0,files[0]),('dev',150,files[1])]:
        raw=read(p)
        assert len(raw)==(150 if start==0 else 75)
        for idx,k in enumerate(sorted(raw,key=order),start):
            item=raw[k]
            found=list(match(item))
            label='om%03d'%idx
            summary[label]=dict(batch=prefix,n=len(found),article=source(raw,k))
            if found:all_items[label]=(k,item,found)
    assert len({z['article']for z in summary.values()})==225 and len(all_items)==57 and sum(z['n']for z in summary.values())==138
    assert sum(z['n']for z in summary.values()if z['batch']=='dev')==33
    code=['omission.md','omission_stage.py','fetch.py','gold.py','reader_marks.py','omission_trial.py','shelf_collect.py','shelf_finish.py']
    keep(DATA/'chosen.json',dict(sources=list(map(sha,files)),papers=summary,code={k:sha(here/k)for k in code}))
    print('candidate papers',len(all_items),sha(DATA/'chosen.json'),flush=True)
    return all_items
def clean(doc):
    c=fitz.open()
    c.insert_pdf(doc,annots=False,widgets=False,links=False)
    c.set_metadata({})
    return c
def exact(book,t):
    m=book.anchor(t)
    return m if not isinstance(m,str)and book.check(m)else None
def start(m):
    return (m['page'],m['begin'])
def end(m):
    return (m['page'],m['begin']+len(m['pts']))
def measure(label,entry):
    key,src,events=entry
    i=int(label[2:])
    base=lab/('extension'if i>=150 else'')
    assert re.fullmatch('[a-zA-Z0-9.-]+',key)and '..'not in key
    paths=[base/'papers'/(key+'v'+v+'.pdf')for v in ('1','2')]
    out=dict(idx=i,potential=len(events),drawn=0)
    if any(not p.is_file()for p in paths):
        return dict(**out,absent='unavailable',reject=dict(download=len(events)))
    group=''if i<84 else'fresh'if i<100 else'final50'if i<150 else'extension'
    primary=lab/group/'pairs'/('ar%02d'%i)/'lock.json'
    assert primary.exists()and read(primary)['original']==[sha(p)for p in paths]
    out.update(origin=sha(primary))
    old,new=src['1'],src['2']
    reject=Counter();hr=[];refs={}
    with fitz.open(paths[0])as orig,fitz.open(paths[1])as newpdf,clean(orig)as A,clean(newpdf)as C:
        buf=C.tobytes(garbage=3,deflate=True,no_new_id=True)
        with fitz.open(stream=buf,filetype='pdf')as B:
            left=Book(A);right=Book(B)
            different=[''.join(t[0][j][0]for t in right.sheets).lower()for j in range(2)]
            reserved=set()
            def add(rec):
                block={(rec['source'],*k)for k in rec['before']}
                if block&reserved:return False
                reserved.update(block);hr.append(rec);return True
            for x,l,u,r,v in events:
                mark=exact(left,old[x])
                if not mark:reject['source']+=1;continue
                if any(compact(old[x]).lower()in z for z in different):
                    reject['still_present']+=1;continue
                a=exact(left,old[l]);b=exact(left,old[r])
                c=exact(right,new[u]);d=exact(right,new[v])
                quality='missing_quote'
                valid=a and b and c and d and end(a)<=start(mark)and end(mark)<=start(b)and end(c)<=start(d)
                if valid:
                    quality='unlinked'
                    def between(A,B):
                        if A['page']!=B['page']:return 1
                        glyphs=right.sheets[A['page']][1]
                        text=right.text[A['page']]
                        return sum(text[h][1][j][0].isalnum()for h,j in glyphs[end(A)[1]:B['begin']])
                    if not between(c,d):quality='closed'
                info=dict(source=mark['page'],before=mark['pts'],kind='unknown',stratum=quality,
                    page=None,after=[],literal=False,witness=['unaligned','absent'])
                if not add(info):reject['overlap']+=1;continue
                for k,t,a1,b1 in ((l,u,a,c),(r,v,b,d)):
                    if not a1 or not b1 or not valid:continue
                    refs[k]=dict(source=a1['page'],page=b1['page'],before=a1['pts'],after=b1['pts'],
                         kind='retained',literal=compact(old[k])==compact(new[t]),witness=['aligned','flank'],
                         stratum='intact'if compact(old[k])==compact(new[t])else'edited')
            orderkey=lambda z:(z['source'],z['before'][0])
            ordered=sorted(refs.values(),key=orderkey)
            lost=sum(not add(z)for z in ordered)
            hr.sort(key=orderkey)
            count=Counter(x['stratum']for x in hr)
            assert sum(count[k]for k in ('closed','unlinked','missing_quote'))+sum(reject.values())==len(events)
            out.update(drawn=len(hr),reject=dict(reject),types=dict(count),controls=len(refs),controlOverlap=lost)
            if hr:
                items=[(z,[b.quad for b in boxes(left.text[z['source']],z['before'])])for z in hr]
                oldbuf=old_copy(orig,items)
                meta=dict(personal=False,group='edition',idx=label,reject=dict(reject),origin=[sha(p)for p in paths])
                out['lock']=write_pair(label,meta,'reviews',oldbuf,buf,hr,count)
                for data in (buf,oldbuf):
                    with fitz.open(stream=data,filetype='pdf')as chk:assert not chk.get_toc()
            return out
def build(batch):
    picks=choose()
    results={}
    stages=DATA/'stage';stages.mkdir(exist_ok=True)
    (DATA/'pairs').mkdir(exist_ok=True)
    for label,entry in picks.items():
        if batch=='test' and int(label[2:])>=150:continue
        f=stages/(label+'.json')
        if f.exists():
            tmp=read(f)
            if tmp.get('lock'):assert tmp['lock']==sha(DATA/'pairs'/label/'lock.json')
        else:
            subprocess.run([sys.executable,here/'ramcheck.py','3201','31200'],stdout=subprocess.DEVNULL,check=True)
            tmp=measure(label,entry)
            keep(f,tmp)
            gc.collect();fitz.TOOLS.store_shrink(97)
        results[label]=tmp
        print(label,tmp.get('types',{}),tmp['reject'],flush=True)
    if batch=='test':return
    assert len(results)==57
    keep(DATA/'inputs.json',dict(original=sha(DATA/'chosen.json'),method=sha(Path(__file__)),files=results))
    print('files',len(results),sum(t['drawn']for t in results.values()),sha(DATA/'inputs.json'))
if __name__=='__main__':
    if '--all'in sys.argv:build('both')
    elif '--test'in sys.argv:build('test')
    else:choose()
