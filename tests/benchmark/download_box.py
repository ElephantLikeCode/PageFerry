"""Download the PDFBox command line bundle and verify Apache's SHA512 before use."""
from fetch import *
version='3.0.8'
root=DATA/'pdfbox'
root.mkdir(exist_ok=True)
fn='pdfbox-app-'+version+'.jar'
def get(url):
    req=urllib.request.Request(url,headers={'User-Agent':'PageFerry round-trip test'})
    with urllib.request.urlopen(req,timeout=75) as r:
        assert urllib.parse.urlsplit(r.geturl()).scheme=='https'
        return r.read(25000000)
for host in ('downloads.apache.org','archive.apache.org/dist'):
    url='https://'+host+'/pdfbox/'+version+'/'+fn
    try:
        hash_=re.search(r'[A-Fa-f0-9]{128}',get(url+'.sha512').decode('ascii')).group(0).lower()
        break
    except Exception as e:print(type(e).__name__,str(e)[:100],flush=True)
else:raise RuntimeError('No official digest')
for link in [url, 'https://repo.maven.apache.org/maven2/org/apache/pdfbox/pdfbox-app/'+version+'/'+fn]:
    try:
        data=get(link)
        assert hashlib.sha512(data).hexdigest()==hash_
        (root/fn).write_bytes(data)
        print(fn,hash_[:12],len(data),flush=True)
        break
    except Exception as e:print(type(e).__name__,str(e)[:100],flush=True)
else:raise RuntimeError("No verified download")
