"""Hold-out excerpts explicitly selected for research questions.
No question or excerpt content appears in the published data."""
from gold import *
import qasper_get as qa
def select(article):
    labels=[('extractive_spans','answer'),('evidence','evidence'),('highlighted_evidence','excerpt')]
    rows=[v['answer']for a in article['qas']for v in a['answers']]
    spaces={}
    bad=Counter();totals=Counter()
    for field,kind in labels:
        for obj in rows:
            for s in obj[field]or []:
                totals[kind]+=1
                t=compact(s)
                if s.strip().upper().startswith(('FLOAT SELECTED','FIGURE SELECTED','TABLE SELECTED'))or not any(c.isalnum()for c in t):
                    bad['placeholder']+=1;continue
                if t in spaces:
                    bad['duplicate']+=1;continue
                spaces[t]=kind
    return spaces,bad,totals
def stage(i,k,article):
    dest=pairs/('qa%02d'%i)
    if (dest/'lock.json').is_file():return
    versions=[qa.file(k,v)for v in ('v1','')]
    if not all(f.is_file()for f in versions):return
    dest.mkdir(exist_ok=True,parents=True)
    spaces,reject,totals=select(article)
    meta=dict(edition=k,personal=False,group='edition',idx=i,original=[sha(p)for p in versions],
        available=len(spaces),raw_counts=dict(totals),unique_counts=dict(Counter(spaces.values())))
    d=[fitz.open(f)for f in versions]
    try:
        if any(not len(z)or z.needs_pass or z.is_repaired for z in d):
            print(i,'unusable',flush=True);return
        meta['pages']=[len(t)for t in d]
        def clean(v):
            out=fitz.open()
            out.insert_pdf(v,annots=False,links=False,widgets=False)
            return out
        old,new=map(clean,d)
        A=Book(old);B=Book(new)
        meta['same_text']=[v[0][0][0]for v in A.sheets]==[w[0][0][0]for w in B.sheets]
        meta['identity']=meta['original'][0]==meta['original'][1]
        meta['split']='qacontrol'if meta['same_text']else 'qarevised'
        truth={};done=set();opts=[]
        for span,kind in spaces.items():
            x=A.anchor(span)
            if isinstance(x,str):reject['before_'+x]+=1;continue
            y=B.anchor(span)
            if isinstance(y,str):reject['after_'+y]+=1;continue
            if not A.check(x)or not B.check(y):reject['geometry']+=1;continue
            tag=(x['page'],x['pts'][0][0],x['pts'][0][1],x['pts'][-1][0],x['pts'][-1][1],
                y['page'],y['pts'][0][0],y['pts'][0][1],y['pts'][-1][0],y['pts'][-1][1])
            if tag in done:reject['same_geometry']+=1;continue
            done.add(tag)
            opts.append(dict(kind=kind,source=x['page'],before=x['pts'],page=y['page'],after=y['pts'],
                lines=[len(boxes(A.text[x['page']],x['pts'])),len(boxes(B.text[y['page']],y['pts']))],
                literal=compact(at(A.text[x['page']],x['pts']))==compact(at(B.text[y['page']],y['pts']))))
        for ix,r in enumerate(sorted(opts,key=lambda r:order('qa-trial/'+str(r['before'])+str(r['source'])))):
            key='case-%04d'%(ix+1)
            b=boxes(A.text[r['source']],r['before'])
            page=old[r['source']]
            annot=page.add_highlight_annot([z.quad for z in b])
            annot.set_info(title="Reader",content=key)
            old.xref_set_key(annot.xref,"NM",fitz.get_pdf_str("pf-"+key))
            annot.update()
            truth[key]=r
        assert len(truth)+sum(reject.values())==sum(totals.values())
        meta.update(n=len(truth),reject=dict(reject),strata=dict(Counter(v['kind']for v in opts)))
        dump(dest/'truth.json',truth)
        if truth:
            for book,f in [(old,'old.pdf'),(new,'new.pdf')]:
                (dest/f).write_bytes(book.tobytes(garbage=3,deflate=True,no_new_id=True))
            with fitz.open(dest/'old.pdf')as u,fitz.open(dest/'new.pdf')as v:
                loaded={}
                for p in u:
                    marks=list(p.annots())
                    if not marks:continue
                    z=lines(p)
                    for ann in marks:
                        key=ann.info['content']
                        assert key not in loaded and ann.type[1]=='Highlight'
                        got=points_in(z,rects(ann))
                        assert got==truth[key]['before'] and got==under(z,rects(ann))
                        loaded[key]=got
                assert set(truth)==set(loaded)
                assert not any(list(p.annots())for p in v)
                assert [lines(p)for p in v]==B.text
            meta['input_sha256']=[sha(dest/f)for f in ('old.pdf','new.pdf')]
        meta['gold']=sha(dest/'truth.json')
        dump(dest/'lock.json',meta)

        print(i,meta['split'],len(spaces),len(truth),meta['strata'],flush=True)
    finally:
        for doc in d:doc.close()
if __name__=='__main__':
    for i,(k,o)in enumerate(qa.chosen().items()):stage(i,k,o)
