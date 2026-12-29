from pathlib import Path
from urllib.request import urlopen,Request
from urllib.parse import urlsplit
import hashlib,sys,json
from collections import Counter
import fitz
here=Path(__file__).resolve().parent
base=here/'draught'
src='https://planex2d.org/docs/_static/exercises/planex2d-exercises.pdf'
def sig(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def fix(f,value):
    assert not f.is_symlink()and f.resolve().is_relative_to(base.resolve())
    blob=value if isinstance(value,bytes)else(json.dumps(value,sort_keys=True,separators=(',',':'))+'\n').encode('utf8')
    if not f.exists():
        f.parent.mkdir(exist_ok=True,parents=True)
        with f.open('xb')as out:out.write(blob)
    assert f.read_bytes()==blob
def read(f):return json.loads(f.read_bytes())
def fetch():
    file=base/'plans.pdf'
    if not file.exists():
        with urlopen(Request(src,headers={'User-Agent':'PageFerry Offline Benchmark'}),timeout=60)as f:
            assert urlsplit(f.url).scheme=='https'and urlsplit(f.url).netloc=='planex2d.org'
            b=f.read(18*1024**2+1)
        assert len(b)<=18*1024**2 and b.startswith(b'%PDF-')
        fix(file,b)
    with fitz.open(file)as doc:
        spec=dict(source=src,data=sig(file),pages=len(doc),author='Sebastian Hirnschall',license='CC BY-NC-SA 4.0',year=2026)
        print(spec)
        print('sizes',Counter(str(p.rect)for p in doc))
        print('rotations',Counter(p.rotation for p in doc))
        print('content',Counter((p.get_text('text').count('planex2d'),len(p.get_links()),sum(1 for a in p.annots()))for p in doc))
        assert not doc.needs_pass and doc.page_count==54 and all('CC BY-NC-SA' in p.get_text()for p in doc if p.number not in (0,))
        fix(base/'website.json',spec)
if __name__=='__main__':fetch()
