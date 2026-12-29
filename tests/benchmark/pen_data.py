"""Public pen digits by Alpaydin & Alimoglu, UCI 81, CC BY 4.0.
https://doi.org/10.24432/C5MG6K
Download only the publisher ZIP archive into the independent benchmark.
Never extract file paths from ZIP entries.
"""
from pathlib import Path
import sys,os,re,hashlib,zipfile,io,json,urllib.request
BASE=Path(os.environ.get('PF_LAB','local/round05')).resolve()/'digits'
URL='https://archive.ics.uci.edu/static/public/81/pen+based+recognition+of+handwritten+digits.zip'
def digest(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_bytes())
def put(p,d):
    data=json.dumps(d,ensure_ascii=True,separators=(',',':')).encode()
    if p.is_file():assert p.read_bytes()==data
    else:p.write_bytes(data)
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k):raise RuntimeError('no redirect')
def acquire():
    BASE.mkdir(exist_ok=True)
    archive=BASE/'uci81.zip'
    if archive.exists():data=archive.read_bytes()
    else:
        if '--download'not in sys.argv:raise FileNotFoundError('pass --download or supply matching uci81.zip')
        with urllib.request.build_opener(NoRedirect()).open(URL,timeout=55)as response:
            assert response.geturl()==URL
            data=response.read(4000000)
    assert 100000<len(data)<4000000
    assert digest(data)=='1e02bea023613c2b11c9492f6f34caf975420455934f3527d270cee9a1f03b64'
    with zipfile.ZipFile(io.BytesIO(data))as z:
        names={Path(k).name:k for k in z.namelist()}
        key=names['pendigits-orig.tes.Z']
        assert 0<z.getinfo(key).file_size<950000
        source=z.read(key);assert source[:2]==b'\x1f\x9d'
        if not archive.exists():archive.write_bytes(data)
        receipt=dict(source=URL,dataset='10.24432/C5MG6K',license='CC BY 4.0',archive=digest(data),input=key,compressed=digest(source))
        put(BASE/'origin.json',receipt)
        print('public data',len(data),len(source),digest(data),digest(source))
        return source
if __name__=='__main__':acquire()
