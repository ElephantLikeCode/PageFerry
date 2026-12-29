"""Python A4, selected from originals only. No results read by this program."""
from gold import *
from python_docs import root
import random,gc
kinds=['letter','digit','tiny','word','phrase']
def get_pdf(i,k,meta):
    file=root/str(i)/k
    assert sha(file)==meta['sha256']
    doc=fitz.open(file)
    assert len(doc)==meta['pages'] and doc.is_pdf and not doc.needs_pass
    return doc
def stripped(pdf,extract):
    a=fitz.open()
    starts=[0,len(pdf)//2-15,len(pdf)-30]if extract else[0]
    for j,start in enumerate(starts):
        a.insert_pdf(pdf,from_page=start,to_page=start+29 if extract else len(pdf)-1,
            links=False,annots=False,widgets=False,final=j==len(starts)-1)
    return a
def candidates(book,key):
    rng=random.Random(int(order('source/py311/'+key),16))
    reserve=defaultdict(list);all_n=Counter()
    def offer(k,t):
        row=reserve[k];all_n[k]+=1
        if len(row)<180:row.append(t)
        else:
            index=rng.randrange(all_n[k])
            if index<180:row[index]=t
    for page,txt in enumerate(book.text):
        for j,(_,chars)in enumerate(txt):
            line=''.join(c for c,_ in chars)
            if len(line)!=len(chars):continue
            for n,t in enumerate(line):
                if t.isalpha():offer('letter',(page,j,n,n+1))
                if t.isdigit():offer('digit',(page,j,n,n+1))
                if t.isalnum() and n+10<=len(line):
                    end=n+rng.randint(10,min(20,len(line)-n))
                    if sum(x.isalnum()for x in line[n:end])>=(end-n)//2:offer('phrase',(page,j,n,end))
            current=''
            for n,(c,b)in enumerate(chars):
                prev=chars[n-1][1]if n else b
                # Restore a whitespace break in the nonblank glyph stream.
                if n and b[0]-prev[2]>.12*max(1,b[3]-b[1]):current+=' '
                current+=c
            for m in re.finditer(r'(?<!\w)[^\W\d]\w{1,7}(?!\w)',current):
                l=m.start()-current[:m.start()].count(' ');r=l+len(m[0])
                if line[l:r]!=m[0]:continue
                offer('tiny' if len(m[0])<=3 else 'word',(page,j,l,r))
    used=set();picks=[];types=Counter()
    for k in kinds:rng.shuffle(reserve[k])
    for _ in range(6):
        for kind in kinds:
            while reserve[kind]:
                p,j,l,r=reserve[kind].pop()
                hit=dict(page=p,pts=[[j,i]for i in range(l,r)])
                occupied={(p,j,i)for i in range(l,r)}
                if used&occupied or not book.check(hit):continue
                if len(compact(at(book.text[p],hit['pts'])))==0:continue
                used.update(occupied);types[kind]+=1
                picks.append(dict(kind=kind,source=p,before=hit['pts']))
                break
    return picks,dict(types)
def raw(t):return t[0][0][0]
def cut(book,p,k,n):
    rows,glyphs=book.sheets[p];s,loc=rows[0]
    if k<0 or n<=0 or k+n>len(loc):return
    if (k and loc[k-1]==loc[k])or(k+n<len(s) and loc[k+n]==loc[k+n-1]):return
    return [list(t)for t in glyphs[loc[k]:loc[k+n-1]+1]]
def witness(A,B,item):
    p=item['source'];s=raw(A.sheets[p]);g=A.sheets[p][1];loc=A.sheets[p][0][0][1]
    try:
        k=loc.index(g.index(tuple(item['before'][0])))
    except ValueError:return 'source_cluster'
    q=compact(at(A.text[p],item['before']));n=len(q)
    if cut(A,p,k,n)!=item['before']:return 'source_cluster'
    assert s[k:k+n]==q
    key={};support=[]
    for tag,left,right in (('before',36,0),('after',0,36),('both',18,18)):
        if k<left or k+n+right>len(s):continue
        piece=s[k-left:k+n+right]
        for book in (A,B):
            spots=[]
            for ip,sheet in enumerate(book.sheets):
                txt=raw(sheet)
                where=txt.find(piece)
                if where<0:continue
                spots.append((ip,where+left))
                if txt.find(piece,where+1)!=-1:spots.append(None)
                if len(spots)>1:break
            if len(spots)!=1:break
        else:
            x,y=spots[0]
            dest=cut(B,x,y,n)
            if not dest:return 'target_cluster'
            assert compact(at(B.text[x],dest))==q
            key[x,y]=(x,dest);support.append(tag)
    if not key:return 'absent_or_no_witness'
    if len(key)!=1:return 'conflict'
    x,dest=next(iter(key.values()))
    if not B.check(dict(page=x,pts=dest)):return 'target_geometry'
    return dict(**item,page=x,after=dest,lines=[1,len(boxes(B.text[x],dest))],literal=True,witness=support)
def save_pair(d,meta,A,old,new,items):
    d.mkdir(parents=True,exist_ok=True)
    truth={'case-%04d'%(i+1):it for i,it in enumerate(items)}
    dump(d/'truth.json',truth)
    if truth:
        clone=fitz.open()
        clone.insert_pdf(old,annots=False,links=False,widgets=False)
        for k,o in truth.items():
            p=clone[o['source']]
            mark=p.add_highlight_annot(boxes(A.text[p.number],o['before']))
            mark.set_info(title='Reader',content=k)
            clone.xref_set_key(mark.xref,'NM',fitz.get_pdf_str('paper-'+k))
            mark.update()
        for doc,file in ((clone,'old.pdf'),(new,'new.pdf')):
            (d/file).write_bytes(doc.tobytes(deflate=True,garbage=3,no_new_id=True))
        clone.close()
        with fitz.open(d/'old.pdf')as pdf,fitz.open(d/'new.pdf')as dst:
            cache={};found=set()
            for p in pdf:
                anns=list(p.annots())
                if not anns:continue
                txt=lines(p)
                for mark in anns:
                    name=mark.info['content'];hit=truth[name]
                    assert hit['source']==p.number and hit['before']==points_in(txt,rects(mark))
                    assert name not in found
                    found.add(name)
                    for pg in hit.get('targets',[])or([hit['page']]if hit['page']is not None else[]):
                        if pg not in cache:cache[pg]=lines(dst[pg])
                        assert points_in(cache[pg],boxes(cache[pg],hit['after']))==hit['after']
                        assert compact(at(txt,hit['before']))==compact(at(cache[pg],hit['after']))
            assert set(truth)==found
        meta.update(input_sha256=[sha(d/file)for file in ('old.pdf','new.pdf')])
    meta.update(n=len(items),gold=sha(d/'truth.json'),pages=[len(old),len(new)],strata=dict(Counter(t['kind'] for t in items)))
    dump(d/'lock.json',meta)
def generate(i,name,facts):
    main=pairs/('py%02d'%i);control=pairs/('cp%02d'%i)
    if (main/'lock.json').is_file() and (control/'lock.json').is_file():return
    orig,ref=facts
    extract=max(v['pages']for v in facts)>300
    data=dict(personal=False,group='edition',edition=name,extract=extract,original=[v['sha256']for v in facts])
    with get_pdf(9,name,orig)as file, stripped(file,extract)as old:
        A=Book(old)
        sampled,kinds=candidates(A,name)
        data.update(sampled=kinds,source_hash=digest(json.dumps(sampled,sort_keys=True)))
        with get_pdf(2,name,ref)as latest,stripped(latest,extract)as new:
            B=Book(new)
            choices=[];rej=Counter()
            for pick in sampled:
                trial=witness(A,B,pick)
                if isinstance(trial,str):rej[trial]+=1
                elif any(z['page']==trial['page']and z['after']==trial['after']for z in choices):rej['duplicate']+=1
                else:choices.append(trial)
            del B
            split='pycontrol' if orig['sha256']==ref['sha256'] else 'python'
            if not(main/'lock.json').is_file():save_pair(main,dict(**data,split=split,reject=dict(rej)),A,old,new,choices)
        del new
        gc.collect()
        rng=random.Random(int(order('reverse/py311/'+name),16))
        seq=[p for p in range(len(old))for _ in range(rng.randrange(3))]
        rng.shuffle(seq)
        with fitz.open()as neg:
            neg.new_page(width=540,height=725).insert_text((45,56),'Version control sample')
            for j,p in enumerate(seq):
                neg.insert_pdf(old,from_page=p,to_page=p,links=False,annots=False,widgets=False)
            items=[]
            for u in sampled:
                hits=[p+1 for p,k in enumerate(seq)if k==u['source']]
                items.append(dict(source=u['source'],before=u['before'],page=hits[0] if len(hits)==1 else None,
                     kind=['drop','keep','double'][len(hits)],stratum=u['kind'],literal=True,targets=hits,after=u['before'],lines=[1,1]))
            if not(control/'lock.json').is_file():save_pair(control,dict(**data,split='pyneg'),A,old,neg,items)
        print(i,len(sampled),len(choices),dict(rej),flush=True)
if __name__=='__main__':
    a,b=[read(root/(str(i)+'.json'))['documents']for i in (9,2)]
    common=sorted(a.keys()&b.keys())
    assert len(common)==28
    for i,name in enumerate(common):
        generate(i,name,[a[name],b[name]])
        gc.collect()
    for arm in ('python','pycontrol','pyneg'):
        use=[read(f)for pattern in ['py*/lock.json','cp*/lock.json']for f in pairs.glob(pattern)if read(f)['split']==arm]
        print(arm,len(use),sum(e['n']for e in use),sum([Counter(e['strata'])for e in use],Counter()))
