"""Fetch PDF blobs from two pinned open course distributions."""
import time,urllib.error
from lecture_sources import *
lab=Path(__file__).resolve().parent
def registration():
    manifest=read(base/'source.json')
    assert manifest['url']==url and manifest['archive']=='06e484103d21ead80ec7675059d3ffe66f39f51bfcb9c77a00fbbfb1c85546dc'
    assert h((base/'uji.zip').read_bytes())==manifest['archive']
    groups={}
    for i,(slug,sha)in enumerate(sources):
        state=read(base/('public%d.json'%i))
        assert state['id']==slug and state['rev']==sha
        for k,info in sorted(state['docs'].items()):
            x=re.fullmatch(r'lectures/se(0[0-9]|10)-[a-z]+\.pdf'if i else r'202([34])[ws]t/([0-9]{2})-[a-z]+\.pdf',k)
            if not x:continue
            key='a'+x[1]if i else ('b'if x[1]=='3'else'c')+x[2]
            assert key not in groups and 0<info['bytes']<26000000
            groups[key]=dict(url='https://raw.githubusercontent.com/'+slug+'/'+sha+'/'+k,**info)
    assert set(groups)=={'a%02d'%i for i in range(11)}|{z+'%02d'%i for z in 'bc'for i in range(1,13)}
    assert sum(v['bytes']for v in groups.values())==265005441
    plan=dict(items=groups,letters=h((base/'source.json').read_bytes()),
              code={f:h((lab/f).read_bytes())for f in ['lecture_sources.py','lecture_sample.md','course_files.py','uji_letters.py']})
    emit(base/'chosen.json',plan)
    return groups
def validate(record,raw):
    assert raw.startswith(b'%PDF-')and len(raw)==record['bytes']
    digest=hashlib.sha1(('blob %d\0'%len(raw)).encode()+raw).hexdigest()
    assert digest==record['digest']
def fetch_all():
    selection=registration()
    stored=base/'library'
    for k,item in sorted(selection.items()):
        dst=stored/(k+'.pdf')
        if not dst.exists():
            try:
                data=pull(item['url'],item['bytes'])
                validate(item,data)
                emit(dst,data)
            except urllib.error.HTTPError as e:
                print('blocked',k,e.code,flush=True)
                if e.code in [403,429]:raise
                continue
            except (urllib.error.URLError,ConnectionError,TimeoutError)as e:
                print('transport',k,type(e).__name__,flush=True);continue
            time.sleep(2.3)
        validate(item,dst.read_bytes())
        print(k,item['bytes'],flush=True)
def census():
    import fitz
    fitz.TOOLS.mupdf_display_errors(False)
    fitz.TOOLS.mupdf_display_warnings(False)
    files={}
    for k,item in sorted(registration().items()):
        dst=base/'library'/(k+'.pdf')
        if not dst.exists():print(k,'missing');continue
        validate(item,dst.read_bytes())
        z=files[k]=dict(sha256=h(dst.read_bytes()))
        with fitz.open(dst)as f:
            n=len(f)
            points=4 if k.startswith('a')else 12
            picks=[(2*j+1)*n//(2*points)for j in range(points)]
            z.update(pages=n,locked=f.needs_pass)
            if f.needs_pass:continue
            z.update(selected=picks,glyphs=[len(f[p].get_text().strip())for p in picks],
                rotation=[f[p].rotation for p in picks],size=[list(f[p].rect)for p in picks],outline=len(f.get_toc()),
                anns=sum(sum(1 for n,t,_ in f.page_annot_xrefs(p) if t not in (fitz.PDF_ANNOT_POPUP,fitz.PDF_ANNOT_LINK))for p in range(n)))
            print(k,n,z['outline'],z['anns'],min(z['glyphs']),max(z['glyphs']),set(z['rotation']))
        fitz.TOOLS.store_shrink(90)
    if len(files)==35:emit(base/'editions.json',dict(registered=h((base/'chosen.json').read_bytes()),files=files))
if __name__=='__main__':
    if sys.argv[1]=='register':print(len(registration()),h((base/'chosen.json').read_bytes()))
    if sys.argv[1]=='download':fetch_all()
    if sys.argv[1]=='census':census()
