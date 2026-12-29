"""Read the 11 UNIPEN writer files in memory. No archive paths extracted.
Llorens, Prat, Marzal & Vilar (2007), UJI Pen Characters. UCI ML Repository.
https://doi.org/10.24432/C5731G  — CC BY 4.0.
"""
from pathlib import Path
import urllib.request,io,re,zipfile,json,hashlib,sys
base=Path(__file__).resolve().parent/'margin-test'
url='https://archive.ics.uci.edu/static/public/160/uji+pen+characters.zip'
def h(x):return hashlib.sha256(x).hexdigest()
def emit(path,doc):
    assert path.resolve().is_relative_to(base.resolve())and not path.is_symlink()
    b=doc if isinstance(doc,bytes)else (json.dumps(doc,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode()
    if not path.exists():
        path.parent.mkdir(exist_ok=True,parents=True)
        with path.open('xb') as f:f.write(b)
    assert path.read_bytes()==b,path.name
def read(f):return json.loads(f.read_bytes())
class No(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a):raise ValueError('no redirect')
def fetch():
    base.mkdir(exist_ok=True)
    dst=base/'uji.zip'
    if not dst.is_file():
        req=urllib.request.Request(url,headers={'User-Agent':'PageFerry public data evaluation, single dataset download/1.0'})
        with urllib.request.build_opener(No).open(req,timeout=51)as web:
            assert web.geturl()==url and web.status==200
            b=web.read(1000001)
        assert len(b)<=1000000 and b[:4]==b'PK\x03\x04'
        emit(dst,b)
    sources=parts(dst.read_bytes())
    meta=dict(url=url,archive=h(dst.read_bytes()),files={k:h(v)for k,v in sources.items()})
    emit(base/'source.json',meta)
    print(meta['archive'],len(sources),list(sources)[:1])
    print([(k,v.count(b'.SEGMENT'),v.count(b'.PEN_DOWN'))for k,v in sources.items()])
    block=sources[sorted(sources)[0]].split(b'.SEGMENT',1)[1]
    print(str(block[:139]))
def parts(raw):
    with zipfile.ZipFile(io.BytesIO(raw))as z:
        assert len(z.infolist())<80 and sum(t.file_size for t in z.infolist())<3000000
        papers={}
        for t in z.infolist():
            m=re.fullmatch(r'(?:[A-Za-z0-9._-]+/)*UJIpenchars-w([01]\d)',t.filename)
            if not m:continue
            k=m[1]
            assert k not in papers and t.file_size<165000
            papers[k]=z.read(t)
    assert set(papers)=={'%02d'%i for i in range(1,12)},sorted(papers)
    return papers
if __name__=='__main__':fetch()
