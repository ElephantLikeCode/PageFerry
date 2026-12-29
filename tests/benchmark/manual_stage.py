"""No matching engine is imported. One old PDF per title, three blind treatments."""
from manual_fetch import root,lab,sources,ensure,read,record,addr
from gold import sha,compact,join,at,points_in,boxes,lines,DATA
from reader_marks import old_copy,write_pair
from pathlib import Path
from collections import Counter,defaultdict
import gc,sys,os,hashlib,fitz,subprocess
from bisect import bisect_right
assert DATA==root
digests=['7dfccd4af7410d1dc1bfa41d6b49827379a0b49a65b253756b51ad658b2d0eac',
'c6bb534650964d0ea39d66b583cce187f05889ecc235ada97c4c586f856ad593',
'026ad98c79fb66a6dff874d8b0a008e1d3efa542ebc1c962ec151a0c0ba34f23']
def catalog():
    docs={k:read(root/(k+'.json'))for k in sources}
    assert [m['archive']for m in docs.values()]==digests
    common=sorted(set.intersection(*[set(v['manuals'])for v in docs.values()]))
    assert len(common)==28 and all(len(v['manuals'])==29 for v in docs.values())
    pages={}
    for k,m in docs.items():
        assert m['url']==addr(sources[k])
        for file,x in m['manuals'].items():
            path=root/k/file
            assert path.resolve().parent==(root/k).resolve()and sha(path)==x
            with fitz.open(path)as pdf:pages.setdefault(file,{})[k]=len(pdf)
    ids={'m%02d'%i:f for i,f in enumerate(common)}
    selection={k:story(root/'base'/f)for k,f in ids.items()}
    plan=dict(batches=docs,titles=ids,pages=pages,controls=selection,
        sources={x:sha(lab/x)for x in ['manual-plan.md','manual_fetch.py','manual_stage.py','reader_marks.py','gold.py','grade.py']})
    if not (root/'criteria.json').is_file():assert not list(root.glob('outputs/*/*/run.json'))
    record(root/'criteria.json',plan)
    return plan
def story(path):
    with fitz.open(path)as d:
        n=len(d)
        if n<12:return {'reason':'short'}
        toc=sorted(set([p-1 for level,title,p in d.get_toc()if level==1 and 1<=p<=n]))+[n]
        groups=[[i,j]for i,j in zip(toc,toc[1:])if 0<j-i<=n*.4]
        if len(groups)<2:return {'reason':'outline'}
        def closest(t):return min(groups,key=lambda e:(abs(sum(e)*1.5-t*n),e[0]))
        a=closest(1);groups.remove(a);b=closest(2)
        return dict(remove=a,twice=b)
def chosen(n):
    if n<=100:return list(range(n))
    return [round(i*(n-1)/99)for i in range(100)]
def stamp(slot,n):return hashlib.sha256(('manual-volume/v1/'+slot+'/'+str(n)).encode()).digest()
def derive(text,k,slot):
    # Select without seeing a destination or the result of any transfer.
    flat,indices=join(text)
    body,loc=flat[0]
    occupied=set()
    picks=[];missing=[]
    for task in ['short','phrase','line']:
        priority=sorted(range(len(text)),key=lambda j:stamp(slot+task,j))
        for y in priority:
            row=text[y][1];n=len(row)
            if not n or n>240:continue
            seed=stamp(task+slot,y)
            length={'short':3+seed[0]%6,'phrase':14+seed[1]%16,'line':n}[task]
            if task=='line'and not 31<=n<=110:continue
            if n<length:continue
            start=int.from_bytes(seed[3:6],'big')%(n-length+1)
            pts=[[y,z]for z in range(start,start+length)]
            if occupied.intersection(map(tuple,pts)):continue
            target=compact(at(text,pts))
            if len(target)<length//2 or '\ufffd'in target or not any(c.isalnum()for c in target):continue
            rect=boxes(text,pts)
            if not rect or points_in(text,rect)!=pts:continue
            if not compact(row[start][0]) or not compact(row[start+length-1][0]):continue
            left=loc.index(indices.index((y,start)))
            end=left+len(target)
            if body[left:end]!=target:continue
            word=body[max(0,left-32):end+32]
            meta=dict(source=k,before=pts,stratum=task)
            picks.append((meta,[q.quad for q in rect],left,word,target))
            occupied.update(map(tuple,pts));break
        else:missing.append(task)
    return picks,missing
class Index:
    # Retain compact strings only. For a large volume, keep glyph
    # coordinates for just the active page. Page boundaries are hard.
    def __init__(self,d,take=False,slot=''):
        self.doc=d;self.current=-1;self.offset=[];self.picks=[];self.rejected=Counter()
        wanted=set(chosen(len(d)))if take else set()
        seq=[];pos=0
        for i,p in enumerate(d):
            data=lines(p);s=join(data)[0][0][0]
            assert '\0'not in s
            self.offset.append(pos);seq.append(s);pos+=len(s)+1
            if i in wanted:
                out,bad=derive(data,i,slot+'-'+str(i))
                self.picks.extend(out);self.rejected.update(bad)
            if i%80==79:fitz.TOOLS.store_shrink(95)
        self.body='\0'.join(seq)
    def find(self,term,quote):
        if len(term)!=len(quote)+64:return 'context'
        start=self.body.find(term)
        if start<0:return 'different'
        if self.body.find(term,start+1)>=0:return 'repeated'
        k=bisect_right(self.offset,start)-1
        if self.current!=k:
            self.text=lines(self.doc[k]);sheet,self.pts=join(self.text);self.raw,self.mem=sheet[0]
            self.current=k
        u=start-self.offset[k]+32;v=u+len(quote)
        if u<32 or v+32>len(self.raw)or self.raw[u:v]!=quote:return 'bounds'
        sel=[list(z)for z in self.pts[self.mem[u]:self.mem[v-1]+1]]
        rect=boxes(self.text,sel)
        if not rect or points_in(self.text,rect)!=sel or compact(at(self.text,sel))!=quote:return 'position'
        return k,sel
def references(src,b):
    index=Index(b)
    for meta,_,left,key,body in src.picks:
        local=src.find(key,body);hit=index.find(key,body)
        if local!=(meta['source'],meta['before']):yield dict(**meta,kind='unknown',page=None,after=[],literal=False),('old_'+local if isinstance(local,str)else'old_glyphs')
        elif isinstance(hit,str):yield dict(**meta,kind='unknown',page=None,after=[],literal=False),'new_'+hit
        else:yield dict(**meta,page=hit[0],after=hit[1],kind='retained',literal=True,witness=['window','glyphs']),'confirmed'
def press(src,b,positions):
    loc=defaultdict(list)
    for i,n in enumerate(positions):loc[n].append(i)
    for m,_,_,_,_ in src.picks:
        arrival=loc[m['source']]
        for k in arrival:
            before=m['before'];page=lines(b[k])
            assert points_in(page,boxes(page,before))==before
            assert at(page,before)==at(lines(src.doc[m['source']]),before)
        if len(arrival)==1:yield dict(**m,kind='retained',page=arrival[0],after=m['before'],literal=True,witness=['sequence','glyphs']),'confirmed'
        elif len(arrival)==0:yield dict(**m,kind='removed',page=None,after=[],literal=False),'removed'
        else:yield dict(**m,kind='double',page=None,after=m['before'],targets=arrival,literal=True),'double'
def clean(path,order=None):
    with fitz.open(path)as src,fitz.open()as temp:
        temp.insert_pdf(src,links=False,widgets=False,annots=False)
        if order is not None:temp.select(order)
        temp.set_metadata({})
        return temp.tobytes(garbage=3,deflate=True,no_new_id=True)
def release(plan,code):
    file=plan['titles'][code];folder=root/'samples'
    target=folder/(code+'.json')
    if target.is_file():return read(target)
    n=plan['pages'][file]['base']
    seq=plan['controls'][code]
    kinds=['letter','revised']+(['sections']if 'remove'in seq else[])
    results={}
    with fitz.open(stream=clean(root/'base'/file),filetype='pdf')as a:
        x=Index(a,True,code)
        raw=old_copy(a,[(m,box)for m,box,_,_,_ in x.picks])
        assert len(x.picks)+sum(x.rejected.values())==3*min(n,100)
        for job in kinds:
            k=code+job
            positions=None
            if job=='sections':
                positions=[i for i in range(n)if i not in range(*seq['remove'])]+list(range(*seq['twice']))
                blank=clean(root/'base'/file,positions)
            else:blank=clean(root/job/file)
            with fitz.open(stream=blank,filetype='pdf')as b:
                values=[];stat=Counter();across=Counter()
                for mark,origin in (press(x,b,positions)if positions else references(x,b)):
                    values.append(mark);stat[origin]+=1
                    if mark['page']is not None:across['moved'if mark['page']!=mark['source']else'fixed']+=1
                assert len(values)==len(x.picks)
                label=dict(start=n,end=len(b),n=len(values),rejected=dict(x.rejected),classes=dict(stat),where=dict(across),
                           longest=file=='library.pdf',series=job,code=code)
                if values:
                    base=dict(group='edition',personal=False,idx=k,origin=[plan['batches'][t]['manuals'][file]for t in ('base',job if positions is None else 'base')])
                    label['lock']=write_pair(k,base,job,raw,blank,values,stat)
                results[k]=label
                print(k,n,len(b),len(values),dict(stat),flush=True)
            fitz.TOOLS.store_shrink(90);gc.collect()
    record(target,results)
    return results
def make(job):
    (root/'pairs').mkdir(exist_ok=True)
    plan=catalog()
    print(len(plan['titles']),Counter(e.get('reason','usable')for e in plan['controls'].values()),sha(root/'criteria.json'),flush=True)
    if job=='plan':return
    cases={}
    for code in sorted(plan['titles'],key=lambda k:(plan['titles'][k]=='library.pdf',k)):
        if job not in ('all',code):continue
        if not (root/'samples'/(code+'.json')).exists():
            subprocess.run([sys.executable,lab/'ramcheck.py','3900'if plan['titles'][code]=='library.pdf'else'3201','30000'],check=True,stdout=subprocess.DEVNULL)
        cases.update(release(plan,code))
        gc.collect();fitz.TOOLS.store_shrink(96)
    if job=='all':
        assert len(cases)==sum(2+int('remove'in z)for z in plan['controls'].values())
        record(root/'inputs.json',dict(plan=sha(root/'criteria.json'),titles=cases))
        print('done',len(cases),sum(q['n']for q in cases.values()),sha(root/'inputs.json'),flush=True)
if __name__=='__main__':make(sys.argv[1])
