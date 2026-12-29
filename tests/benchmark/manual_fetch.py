"""Fetch exactly three published PSF 3.11 documentation ZIPs.
Read only flat PDF bytes. Never import archive members or follow offsite links.
"""
from urllib.request import Request,build_opener,HTTPRedirectHandler
from urllib.parse import urlsplit
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
import re,sys,json,hashlib
lab=Path(__file__).resolve().parent
root=lab/'python-manuals'
def digest(b):return hashlib.sha256(b).hexdigest()
def pin(k,b):
    assert root.resolve()in k.resolve().parents and not k.is_symlink()
    k.parent.mkdir(exist_ok=True,parents=True)
    if not k.exists():
        with k.open('xb')as f:f.write(b)
    assert digest(k.read_bytes())==digest(b)
def record(k,v):pin(k,(json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True)+'\n').encode())
def read(k):return json.loads(k.read_bytes())
sources={'base':['3.11.0','a4',16662616],'letter':['3.11.0','letter',16782738],'revised':['3.11.10','a4',17523237]}
def addr(info):return 'https://docs.python.org/3.11/archives/python-%s-docs-pdf-%s.zip'%tuple(info[:2])
class SameOrigin(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        x=urlsplit(newurl)
        assert x.scheme=='https'and x.netloc=='docs.python.org'and x.path.split('/')[-1]==req.full_url.split('/')[-1]
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def ensure(k,live=False):
    version,sheet,size=sources[k]
    url=addr(sources[k]);path=root/(k+'.zip')
    if live and not path.exists():
        print('request',k,size,flush=True)
        with build_opener(SameOrigin).open(Request(url,headers={'User-Agent':'PageFerry/1.0 (offline PDF research)'}),timeout=80)as f:
            assert f.status==200 and urlsplit(f.geturl()).netloc=='docs.python.org'
            blob=f.read(size+1)
            assert len(blob)==size and blob.startswith(b'PK'),len(blob)
        pin(path,blob)
    blob=path.read_bytes()
    assert len(blob)==size
    docs={}
    with ZipFile(BytesIO(blob))as z:
        files=z.infolist()
        assert len(files)<128 and sum(t.file_size for t in files)<130*1024*1024
        for member in files:
            file=member.filename.rsplit('/',1)[-1]
            if not re.fullmatch('[a-zA-Z0-9_-]{1,60}[.]pdf',file):continue
            assert file not in docs and member.file_size<48*1024*1024 and member.compress_size>24
            body=z.read(member)
            assert body[:5]==b'%PDF-'and len(body)==member.file_size
            pin(root/k/file,body)
            docs[file]=digest(body)
    meta=dict(url=url,archive=digest(blob),size=size,manuals=docs)
    record(root/(k+'.json'),meta)
    print(k,digest(blob),len(docs),flush=True)
    return meta
if __name__=='__main__':
    for k in sources:ensure(k,'--fetch'in sys.argv)
