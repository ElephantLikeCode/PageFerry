"""Pin the official archived Python PDF builds. Read PDF members only."""
from fetch import DATA,digest
from pathlib import Path
import urllib.request,urllib.parse,urllib.error,zipfile,json,time,io,re,fitz
refs=[
'3.10/archives/python-3.10.22-docs-pdf-a4.zip',
'3.11/archives/python-3.11.18-docs-pdf-a4.zip',
'3.12/archives/python-3.12-docs-pdf-a4.zip',
'zh-cn/3.11/archives/python-3.11.18-docs-pdf-a4.zip',
'zh-cn/3.10/archives/python-3.10.22-docs-pdf-a4.zip',
'3.11/archives/python-3.11-docs-pdf-a4.zip',
'3.11.9/archives/python-3.11.9-docs-pdf-a4.zip',
'3.11.0/archives/python-3.11.0-docs-pdf-a4.zip',
'3.10.0/archives/python-3.10.0-docs-pdf-a4.zip',
'3.11.0/python-3.11.0-docs-pdf-a4.zip']
root=DATA/'python'
def download(i,slug):
    root.mkdir(parents=True,exist_ok=True)
    file=root/(str(i)+'.json')
    if file.exists():return
    folder=root/str(i)
    folder.mkdir(parents=True,exist_ok=True)
    url=('https://www.python.org/ftp/python/doc/' if i>=9 else 'https://docs.python.org/')+slug
    meta=dict(source=url,documents={})
    print('release',i,flush=True)
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'PageFerry/local PDF version comparison'})
        with urllib.request.urlopen(req,timeout=90)as res:
            assert urllib.parse.urlparse(res.geturl()).hostname in ('docs.python.org','www.python.org')
            data=res.read(76_000_001)
            assert len(data)<=76_000_000 and data.startswith(b'PK')
        meta.update(sha256=digest(data),bytes=len(data))
        with zipfile.ZipFile(io.BytesIO(data))as z:
            assert sum(x.file_size for x in z.infolist())<240_000_000
            for info in z.infolist():
                name=Path(info.filename).name
                if not re.fullmatch(r'[a-zA-Z0-9_\-]+\.pdf',name):continue
                assert name not in meta['documents'] and info.file_size<120_000_000
                data=z.read(info)
                assert data.startswith(b'%PDF')
                with fitz.open(stream=data,filetype='pdf')as d:
                    meta['documents'][name]=dict(size=len(data),pages=len(d),sha256=digest(data))
                (folder/name).write_bytes(data)
        print(i,meta['bytes'],{k:v['pages']for k,v in meta['documents'].items()},flush=True)
    except urllib.error.HTTPError as e:
        print(i,e.code,flush=True)
        if e.code not in (404,410):raise
        meta['error']=e.code
    file.write_text(json.dumps(meta,indent=2),encoding='ascii')
if __name__=='__main__':
    for i,k in list(enumerate(refs)):
        if i==9:download(i,k);break
        if i>5 and any((root/(str(j)+'.json')).exists()and json.loads((root/(str(j)+'.json')).read_text())['documents']for j in range(5,i)):break
        download(i,k);time.sleep(2)
