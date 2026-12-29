"""Streaming public-workload constructor. No tool output read."""
from pybuild import root,get_pdf
from gold import *
import random,shutil,time
D=pairs/'fullLibrary'
class Pages:
    def __init__(self,pdf):
        self.pdf=pdf
        self.pages=[]
        for p in pdf:
            self.pages.append(compact(''.join(c for _,row in lines(p) for c,_ in row)))
        self.text='\0'.join(self.pages)
        self.starts=[];x=0
        for page in self.pages:self.starts.append(x);x+=len(page)+1
    def unique(self,key):
        import bisect
        a=self.text.find(key)
        if a<0 or self.text.find(key,a+1)>=0:return
        i=bisect.bisect_right(self.starts,a)-1
        return (i,a-self.starts[i])
    def index(self,i):
        chart=lines(self.pdf[i])
        packs,g=join(chart)
        text,links=packs[0]
        assert text==self.pages[i],i
        return chart,links,g
def choose(doc):
    rng=random.Random(237680196)
    tasks=['digit','token','word','phrase','passage']
    take=[]
    for page in sorted(range(len(doc)),key=lambda i:order('library.full.v1/pick/'+str(i))):
        kind=tasks[len(take)%len(tasks)]
        chart=lines(doc[page])
        if not chart:continue
        packs,g=join(chart)
        pool=[]
        if kind=='passage':
            for i in range(len(chart)-1):
                size=rng.randrange(2,5)
                if i+size>len(chart):continue
                inds=[[j,k]for j in range(i,i+size)for k in range(len(chart[j][1]))]
                if 70<=len(inds)<=300:pool.append(inds)
        else:
            for i,(direction,chars)in enumerate(chart):
                line=''.join(c for c,_ in chars)
                if len(line)!=len(chars):continue
                if kind=='phrase':
                    if len(line)>=22:
                        x=rng.randint(0,len(line)-22);y=rng.randint(x+22,min(len(line),x+52))
                        pool.append([[i,k]for k in range(x,y)])
                    continue
                spaces=''
                for j,(c,b)in enumerate(chars):
                    if j and b[0]-chars[j-1][1][2]>.12*max(1,b[3]-b[1]):spaces+=' '
                    spaces+=c
                pat={'token':r'(?<!\w)[^\W\d]\w{1,2}(?!\w)','word':r'(?<!\w)[^\W\d]\w{3,11}(?!\w)','digit':r'\d'}[kind]
                for hit in re.finditer(pat,spaces):
                    off=hit.start()-spaces[:hit.start()].count(' ')
                    if line[off:off+len(hit[0])]==hit[0]:
                        pool.append([[i,k]for k in range(off,off+len(hit[0]))])
        rng.shuffle(pool)
        for idx in pool[:25]:
            if not idx or not compact(at(chart,idx)):continue
            qs=boxes(chart,idx)
            if not qs or points_in(chart,qs)!=idx:continue
            take.append(dict(source=page,before=idx,kind=kind))
            break
        if len(take)>=400:break
    assert len(take)==400
    return take
def check(A,B,z):
    page=z['source'];chart,links,g=A.index(page)
    before=z['before'];text=A.pages[page]
    q=compact(at(chart,before));n=len(q)
    try:i=links.index(g.index(tuple(before[0])))
    except ValueError:return 'old_cluster'
    if text[i:i+n]!=q or [list(x) for x in g[links[i]:links[i+n-1]+1]]!=before:return 'old_cluster'
    keys=[(18,18),(36,0),(0,36)]+([(0,0)]if n>=64 else[])
    spots=set();w=[]
    for l,r in keys:
        if i<l or i+n+r>len(text):continue
        piece=text[i-l:i+n+r]
        if A.unique(piece)!=(page,i-l):continue
        pos=B.unique(piece)
        if pos:
            pg,off=pos;spots.add((pg,off+l));w.append(str(l)+'-'+str(r))
    if not spots:return 'no_unique_witness'
    if len(spots)>1:return 'conflicting_witnesses'
    pg,off=spots.pop();chart,loc,g=B.index(pg)
    assert B.pages[pg][off:off+n]==q
    after=[list(x)for x in g[loc[off]:loc[off+n-1]+1]]
    if compact(at(chart,after))!=q:return 'new_cluster'
    if points_in(chart,boxes(chart,after))!=after:return 'new_geometry'
    return dict(page=pg,after=after,witness=w)
def build():
    if (D/'lock.json').is_file():print('full book ready');return
    D.mkdir(parents=True,exist_ok=True)
    name='library.pdf'
    v=[read(root/(str(i)+'.json'))['documents'][name]for i in [9,2]]
    with get_pdf(9,name,v[0])as a:
        take=choose(a);dump(D/'selection.json',take)
        print('selected',len(take),len(a),sha(D/'selection.json'),flush=True)
        for n,z in enumerate(take):
            page=a[z['source']]
            key='case-%04d'%(n+1)
            m=page.add_highlight_annot(boxes(lines(page),z['before']))
            m.set_info(title='Reader',content=key)
            a.xref_set_key(m.xref,'NM',fitz.get_pdf_str('book-'+key))
            m.update()
        a.save(D/'old.pdf',garbage=0,no_new_id=True)
    with fitz.open(D/'old.pdf')as a,get_pdf(2,name,v[1])as b:
        for p in [a,b]:
            print('input',len(p),len(p.get_toc()),sum(len(q.get_links()) for q in p),flush=True)
        A=Pages(a);B=Pages(b)
        print('chars',len(A.text),len(B.text),flush=True)
        truth={}
        for n,z in enumerate(take):
            key='case-%04d'%(n+1)
            page=a[z['source']];real=list(page.annots())
            assert len(real)==1 and real[0].info['content']==key
            assert points_in(lines(page),rects(real[0]))==z['before']
            hit=check(A,B,z)
            truth[key]=dict(**z,**(dict(excluded=hit)if isinstance(hit,str)else hit))
        assert sum(len(list(p.annots()))for p in b)==0
        dump(D/'truth.json',truth)
        shutil.copyfile(root/'2'/name,D/'new.pdf')
        data=dict(split='full',personal=False,group='edition',n=len(truth),original=[f['sha256']for f in v],pages=[len(a),len(b)],
                 strata=dict(Counter(t['kind']for t in take)),diagnosis=dict(Counter(t.get('excluded','eligible')for t in truth.values())),
                 input_sha256=[sha(D/f)for f in ('old.pdf','new.pdf')],selection=sha(D/'selection.json'),gold=sha(D/'truth.json'))
        assert data['original'][-1]==data['input_sha256'][-1]
        dump(D/'lock.json',data)
        print(data['diagnosis'],flush=True)
if __name__=='__main__':build()
