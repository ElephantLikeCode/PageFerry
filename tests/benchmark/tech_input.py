from pathlib import Path
import zipfile,io,urllib.request,hashlib,sys,re,os,json
root=Path(os.environ.get("PF_LAB","local/round05")).resolve()/'technical'
link='https://github.com/user-attachments/files/33357253/fcom_synthetic_examples.zip'
def sha(b):return hashlib.sha256(b).hexdigest()
def get():
    root.mkdir(exist_ok=True,parents=True)
    source=root/'test.zip'
    if not source.exists():
        q=urllib.request.Request(link,headers={'User-Agent':'PageFerry-local-evaluation'})
        with urllib.request.urlopen(q,timeout=40)as r:raw=r.read(16777217)
        assert len(raw)<16777217 and raw[:2]==b'PK'
        source.write_bytes(raw)
    data=source.read_bytes()
    print(len(data),sha(data))
    assert len(data)<16777217
    with zipfile.ZipFile(io.BytesIO(data))as bag:
        assert len(bag.namelist())<=32
        for item in bag.infolist():
            print(repr(item.filename[:120]),item.file_size)
            if not item.filename.lower().endswith('.pdf')or item.filename.startswith('__MACOSX'):continue
            assert 0<item.file_size<=12*1024*1024 and not item.is_dir()
            raw=bag.read(item)
            assert raw.startswith(b'%PDF-')
            print('payload',sha(raw))
if __name__=='__main__':get()
