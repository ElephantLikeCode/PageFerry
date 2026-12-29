from pathlib import Path
import re,io,hashlib,tarfile
folder=Path(__file__).parent/'suni'
deb=folder/'SuniPDF-0.94.0-linux-amd64.deb'
def members():
    data=deb.read_bytes()
    assert len(data)==23054076 and hashlib.sha256(data).hexdigest()=='7babd955a7efa454d47549a9efb414ec78a12de1b8bf29f7525305e6c76e4b8f'
    assert data[:8]==b'!<arch>\n'
    i=8
    while i<len(data):
        title=data[i:i+16].strip().decode("ascii").rstrip('/')
        count=int(data[i+48:i+58])
        assert data[i+58:i+60]==b'\x60\n'
        i+=60
        if title.endswith('.tar.xz'):
            with tarfile.open(mode='r:xz',fileobj=io.BytesIO(data[i:i+count]))as arc:
                for item in arc:
                    if item.isfile():
                        yield title,item.name,arc.extractfile(item).read()
        i+=count+count%2
if __name__=='__main__':
  for title,name,b in members():
    if name.endswith('/control'):print(b.decode('utf8')[:600])
    if len(b)>80000 or name.endswith('cli')or 'pdfium'in name:print(name,len(b),hashlib.sha256(b).hexdigest())
