"""Pinned OCR language data used by Gamma, fetched separately for external OCR.
No client documents, PDF artifacts or requests to a recognition service.
"""
from pathlib import Path
from urllib.request import urlopen,Request
import hashlib
root=Path(__file__).parent
rev='87416418657359cb625c412a48b6e1d6d41c29bd'
records=[["eng",4113088,"7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2"],["fra",1130365,"ced037562e8c80c13122dece28dd477d399af80911a28791a66a63ac1e3445ca"],["deu",1525436,"19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d"]]
def models(fetch=False):
    dest=root/'ocr-models'
    dest.mkdir(exist_ok=True)
    assert dest.resolve().parent==root.resolve() and not dest.is_symlink()
    for lang,n,code in records:
        filename=lang+'.traineddata'
        target=dest/filename
        assert not target.is_symlink()
        if not target.is_file() and fetch:
            url='https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/'+rev+'/'+filename
            with urlopen(Request(url,headers={'User-Agent':'PageFerry sample OCR validation'}),timeout=100)as response:
                data=response.read(n+1)
            assert len(data)==n and hashlib.sha256(data).hexdigest()==code
            target.write_bytes(data)
        assert target.stat().st_size==n and hashlib.sha256(target.read_bytes()).hexdigest()==code
        if fetch:print(lang,n,code[:12],flush=True)
    return dest
if __name__=='__main__':models(True)
