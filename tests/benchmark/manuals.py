"""Holdout, cross-lingual unchanged selections. Fixed run before looking at any output.
One-character marks, short repeated terms and longer multiline selections.
Use a distinct unmarked context for each mark, not a uniqueness filter on the highlight.
Unchanged-language controls are isolated by byte hash.
"""
from gold import *
from tex import inputfile,languages,years
import random
def mark_group(A,B,lang):
    rng=random.Random(int(order('TL-202212/'+lang),16))
    ra=[x[0][0][0]for x in A.sheets]
    rb=[x[0][0][0]for x in B.sheets]
    la='\n'.join(ra);lb='\n'.join(rb)
    chunks=[]
    for i,((inp,_s),pts)in enumerate(A.sheets):
        st=inp[0]
        if len(st)<76:continue
        chunks.extend((i,j) for j in range(26,len(st)-26,2))
    rng.shuffle(chunks)
    used=defaultdict(list)
    picked=[]
    rejects=Counter()
    for n in [1,3,7,14,22,50,88,140]*5:
        count=0
        chosen=False
        while chunks and count<1600:
            i,x=chunks.pop()
            count+=1
            y=x+n
            if y+24>=len(ra[i]) or any(x<hi+8 and y>lo-8 for lo,hi in used[i]):rejects['outside']+=1;continue
            text=ra[i][x:y]
            if sum(int(c.isalpha())for c in text)<max(1,n//2):rejects['nonword']+=1;continue
            context=ra[i][x-24:y+24]
            if la.count(context)!=1 or lb.count(context)!=1:rejects['context']+=1;continue
            j=next(j for j,s in enumerate(rb)if context in s)
            z=rb[j].index(context)+24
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
            picked.append(dict(kind='span'+str(n),length=n,source=i,page=j,before=s,after=t,
                lines=[len(boxes(A.text[i],s)),len(boxes(B.text[j],t))],literal=True,repeated=lb.count(text)>1))
            chosen=True;break
        if not chosen:rejects['unfilled']+=1
    rng.shuffle(picked)
    return {'case-%04d'%(k+1):z for k,z in enumerate(picked)},rejects
def create(lang):
    inp=[inputfile(y,lang)for y in years]
    if not all(f.exists() for f in inp):return
    name='tl'+lang.replace('-','')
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
            a.xref_set_key(z.xref,'NM',fitz.get_pdf_str('tl-'+k))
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
        meta=dict(group='edition',edition=lang,split='identity' if src[0]==src[1]else 'tex',original=src,pages=[len(a),len(b)],n=len(truth),personal=False,
            strata=dict(Counter(t['kind']for t in truth.values())),reject=dict(rejects),gold=sha(f/'truth.json'),input_sha256=[sha(f/n)for n in ('old.pdf','new.pdf')])
        dump(f/'lock.json',meta)
        print(name,len(x),len(y),meta['split'],len(truth),sum(t['page']!=t['source']for t in truth.values()),sum(t['repeated']for t in truth.values()),flush=True)
if __name__=='__main__':
    for l in languages:create(l)
