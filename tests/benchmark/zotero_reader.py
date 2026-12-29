"""Extract the reader modules only from Zotero's official Linux tarball.
Neither the installer nor the GUI is launched. No library or profile is used.
Use only at the pinned revision of Zotero PDF Update described in README.
"""
from run import DATA,LAB,save,read,sha
import urllib.request,urllib.parse,hashlib,zipfile,tarfile,re,sys,io
url="https://www.zotero.org/download/client/dl?channel=release&platform=linux-x86_64"
root=LAB/'src/zupdate'
cache=root/'.scaffold/zotero-pdfjs'
build=cache/'resource/reader/pdf/build'
z=DATA/'zotero'
prefix='resource/reader/pdf/build/'
class Check(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,hdrs,newurl):
        u=urllib.parse.urlsplit(newurl)
        if u.scheme!='https'or u.hostname not in ('zotero.org','www.zotero.org','download.zotero.org'):raise ValueError('Unexpected download host: '+str(u.hostname))
        return super().redirect_request(req,fp,code,msg,hdrs,newurl)
def install():
    z.mkdir(parents=True,exist_ok=True)
    archive=z/'reader.tar'
    receipt=z/'receipt.json'
    if not archive.exists():
        req=urllib.request.Request(url,headers={'User-Agent':'PageFerry/0.5 (offline PDF reader compatibility test)'})
        with urllib.request.build_opener(Check()).open(req,timeout=80)as res:
            data=res.read(200000001)
            print(res.geturl(),len(data),flush=True)
            if len(data)>200000000 or not data.startswith((b'BZh',b'\x1f\x8b',b'\xfd7zXZ')): raise ValueError('unexpected package')
            receipt_data=dict(url=res.geturl(),size=len(data),hash=hashlib.sha256(data).hexdigest())
            archive.write_bytes(data);save(receipt,receipt_data)
    info=read(receipt)
    assert sha(archive)==info['hash']
    with tarfile.open(archive,mode='r:*')as bundle:
        names=[f for f in bundle if f.isfile()and f.name.endswith('/omni.ja')and f.size<140000000]
        print('candidates',[(f.name,f.size)for f in names],flush=True)
        pick=next(f for f in names if f.name.endswith('/app/omni.ja'))
        payload=bundle.extractfile(pick).read()
    build.mkdir(exist_ok=True,parents=True)
    with zipfile.ZipFile(io.BytesIO(payload))as files:
        for short in ('pdf.mjs','pdf.worker.mjs'):
            f=files.getinfo(prefix+short)
            assert f.file_size<15000000 and not f.flag_bits&1
            content=files.read(f)
            assert b'getPageData'in content
            file=build/short
            file.write_bytes(content)
            info[short]=sha(file)
            print(short,len(content),info[short][:24])
    save(receipt,info)
if __name__=='__main__':install()
