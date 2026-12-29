"""Supplemental prerecord of public blank form editions.
These are layout test files only. No tax data is supplied or entered."""
from fetch import *
from gold import *
from manuals import mark_group
set_ids="f1040 f1040sr f1040s1 f1040s2 f1040s3 f1040sa f1040sb f1040sc f1040sd f1040se f1040sf f1040sse fw4 fw4p f8863 f8889".split()
editions=[2023,2024]
storage=DATA/'forms'
def get(name,y):
    assert name in set_ids and y in editions
    path=storage/(name+'--'+str(y)+'.pdf')
    return path
def download():
    storage.mkdir(exist_ok=True,parents=True)
    log=storage/'manifest.json'
    info=read(log)if log.exists()else{}
    for name in set_ids:
        for yr in editions:
            path=get(name,yr)
            if path.is_file():
                assert sha(path)==info[path.name]['sha256']
                continue
            url="https://www.irs.gov/pub/irs-prior/"+path.name
            req=urllib.request.Request(url,headers={'User-Agent':'PageFerry PDF-reader compatibility audit (unfilled PDFs; 32 limited downloads)'})
            try:
                with urllib.request.urlopen(req,timeout=45) as z:
                    assert urllib.parse.urlsplit(z.geturl()).hostname=='www.irs.gov'
                    b=z.read(15000000)
                assert b.startswith(b'%PDF-') and len(b)<15000000
                with fitz.open(stream=b,filetype='pdf')as d:
                    assert len(d)>0
                info[path.name]=dict(sha256=digest(b),url=url,size=len(b))
                path.write_bytes(b)
                print(path.name,len(b),flush=True)
            except Exception as e:
                info[path.name]=dict(url=url,error=type(e).__name__,code=getattr(e,'code',''))
                print(path.name,'skipped',info[path.name]['error'],info[path.name]['code'],flush=True)
            dump(log,info);time.sleep(3.5)
def fields(doc):
    # Only type, name, rectangle and flags. No field values are read.
    return sorted((p.number,w.field_name or '',w.field_type,w.field_flags,tuple(round(x,2)for x in w.rect))for p in doc for w in p.widgets())
def create(name):
    orig=[get(name,y) for y in editions]
    if any(not p.exists() for p in orig):return
    key='form'+name[1:];f=pairs/key
    if (f/'lock.json').is_file():return
    f.mkdir(exist_ok=True,parents=True)
    with fitz.open(orig[0])as a,fitz.open(orig[1])as b:
        if any(list(p.annots())for doc in (a,b)for p in doc):print(key,'existing non-widget',flush=True);return
        if a.needs_pass or b.needs_pass or a.is_repaired or b.is_repaired:print(key,'repair or password',flush=True);return
        A=Book(a);B=Book(b)
        truth,rejects=mark_group(A,B,'forms-23-24-'+name)
        widgets=[len(fields(x))for x in (a,b)]
        for k,t in truth.items():
            page=a[t['source']]
            z=page.add_highlight_annot([m.quad for m in boxes(A.text[t['source']],t['before'])])
            z.set_info(title='Reviewer',content=k)
            a.xref_set_key(z.xref,'NM',fitz.get_pdf_str('review-'+k))
            z.update()
        (f/'old.pdf').write_bytes(a.tobytes(garbage=3,deflate=True,no_new_id=True))
        (f/'new.pdf').write_bytes(orig[1].read_bytes())
        with fitz.open(f/'old.pdf')as u,fitz.open(f/'new.pdf')as v:
            got=[]
            assert fields(a)==fields(u)and fields(b)==fields(v)
            for pg in u:
                data=lines(pg)
                for m in pg.annots():
                    k=m.info['content'];got.append(k)
                    assert under(data,rects(m))==truth[k]['before']
            assert len(got)==len(truth)==len(set(got)) and [lines(p)for p in v]==B.text
        dump(f/'truth.json',truth)
        lock=dict(group='edition',edition=name,split='forms',original=[sha(p)for p in orig],pages=[len(a),len(b)],n=len(truth),
          widgets=widgets,personal=False,strata=dict(Counter(t['kind']for t in truth.values())),reject=dict(rejects),
          gold=sha(f/'truth.json'),input_sha256=[sha(f/n)for n in ('old.pdf','new.pdf')])
        dump(f/'lock.json',lock)
        print(key,len(a),len(b),len(truth),widgets,sum(t['repeated']for t in truth.values()),flush=True)
if __name__=='__main__':
    if 'download'in sys.argv:download()
    for name in set_ids:
        try:create(name)
        except Exception as e:print(name,'build failed',type(e).__name__,str(e)[:180],flush=True)
