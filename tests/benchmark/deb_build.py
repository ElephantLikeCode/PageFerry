"""Locked short-mark challenge on two Debian editions."""
from gold import *
from deb import languages,pair
import random
def mark_group(A,B,lang):
    rng=random.Random(int(order('Debian-sample-v1/'+lang),16))
    ra=[x[0][0][0]for x in A.sheets]
    rb=[x[0][0][0]for x in B.sheets]
    la='\n'.join(ra);lb='\n'.join(rb)
    chunks=[]
    for i,((inp,_s),pts)in enumerate(A.sheets):
        st=inp[0]
        if len(st)<76:continue
        chunks.extend((i,j) for j in range(26,len(st)-26))
    rng.shuffle(chunks)
    used=defaultdict(list)
    picked=[]
    rejects=Counter()
    def token(book,p,x):
        loc=book.sheets[p][0][0][1]
        l,j=book.sheets[p][1][loc[x]]
        line=book.text[p][l][1]
        sep=lambda k: k<=0 or k==len(line) or line[k][1][0]-line[k-1][1][2]>1.38 or not line[k-1][0].isalnum() or not line[k][0].isalnum()
        if not sep(j):return 0
        a=compact(line[j][0])
        for k in range(j+1,len(line)+1):
            if sep(k):return len(a) if a.isalpha()else 0
            a+=compact(line[k][0])
        return 0
    # Each stratum gets its own reproducible permutation of all possible starts.
    types=['letter','digit','tiny','token','phrase']
    sets={k:chunks[:] for k in types}
    for lst in sets.values():rng.shuffle(lst)
    for kind in types*10:
        chunks=sets[kind]
        count=0
        chosen=False
        while chunks:
            i,x=chunks.pop()
            count+=1
            n=1
            if kind=='letter' and not ra[i][x].isalpha():continue
            if kind=='digit' and not ra[i][x].isdecimal():continue
            if kind=='tiny':n=rng.randint(2,3)
            if kind=='phrase':n=rng.randint(12,20)
            if kind=='token':
                n=token(A,i,x)
                if n<4 or n>8:continue
            y=x+n
            if y+24>=len(ra[i]) or any(x<hi+8 and y>lo-8 for lo,hi in used[i]):rejects['outside']+=1;continue
            text=ra[i][x:y]
            if kind!='digit' and sum(int(c.isalpha())for c in text)<max(1,n//2):rejects['nonword']+=1;continue
            context=ra[i][x-24:y+24]
            if la.count(context)!=1 or lb.count(context)!=1:rejects['context']+=1;continue
            j=next(j for j,s in enumerate(rb)if context in s)
            z=rb[j].index(context)+24
            if kind=='token'and token(B,j,z)!=n:rejects['target_token']+=1;continue
            def cut(book,page,idx):
                glyphs=book.sheets[page][1];loc=book.sheets[page][0][0][1]
                if loc[idx-1]==loc[idx]or loc[idx+n-1]==loc[idx+n]:return None
                return dict(page=page,pts=[list(a)for a in glyphs[loc[idx]:loc[idx+n-1]+1]])
            src=cut(A,i,x);dst=cut(B,j,z)
            if not src or not dst:rejects['ligature']+=1;continue
            if not A.check(src) or not B.check(dst):rejects['geometry']+=1;continue
            s=src['pts'];t=dst['pts']
            assert compact(at(A.text[i],s))==compact(at(B.text[j],t))==text
            used[i].append([x,y])
            picked.append(dict(kind=kind,multiplicity=lb.count(text),length=n,source=i,page=j,before=s,after=t,
                lines=[len(boxes(A.text[i],s)),len(boxes(B.text[j],t))],literal=True,repeated=lb.count(text)>1))
            chosen=True;break
        if not chosen:rejects['unfilled']+=1
    rng.shuffle(picked)
    return {'case-%04d'%(k+1):z for k,z in enumerate(picked)},rejects
def create(lang):
    inp=pair(lang)
    if not all(f.exists() for f in inp):return
    name='db'+lang.replace('_','').lower()
    f=pairs/name
    f.mkdir(exist_ok=True,parents=True)
    if (f/'lock.json').exists():return
    src=[sha(p)for p in inp]
    with fitz.open(inp[0])as x,fitz.open(inp[1])as y,fitz.open()as a,fitz.open()as b:
        a.insert_pdf(x,annots=False,widgets=False,links=False)
        b.insert_pdf(y,annots=False,widgets=False,links=False)
        A=Book(a);B=Book(b)
        truth,rejects=mark_group(A,B,lang)
        for k,t in truth.items():
            p=a[t['source']]
            z=p.add_highlight_annot([m.quad for m in boxes(A.text[t['source']],t['before'])])
            z.set_info(title="Reviewer",content=k)
            a.xref_set_key(z.xref,'NM',fitz.get_pdf_str('db-'+k))
            z.update()
        for doc,path in [(a,'old.pdf'),(b,'new.pdf')]:
            (f/path).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
        with fitz.open(f/'old.pdf')as u,fitz.open(f/'new.pdf')as v:
            got=[]
            for pg in u:
                if not list(pg.annots()):continue
                data=lines(pg)
                for m in pg.annots():
                    k=m.info['content'];got.append(k)
                    assert under(data,rects(m))==truth[k]['before']
            assert len(got)==len(truth)==len(set(got))
            assert [lines(p)for p in v]==B.text
        dump(f/'truth.json',truth)
        meta=dict(group='edition',edition=lang,split='short',original=src,pages=[len(a),len(b)],n=len(truth),personal=False,
            strata=dict(Counter(t['kind']for t in truth.values())),reject=dict(rejects),gold=sha(f/'truth.json'),input_sha256=[sha(f/n)for n in ('old.pdf','new.pdf')])
        dump(f/'lock.json',meta)
        print(name,len(x),len(y),meta['split'],len(truth),sum(t['page']!=t['source']for t in truth.values()),sum(t['repeated']for t in truth.values()),flush=True)
if __name__=='__main__':
    for l in languages:create(l)
