"""Mozilla annotations compatibility tests. Only the selected official fixtures."""
from fetch import DATA,digest
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
import json,sys,time,re,hashlib,fitz
from collections import Counter
rev='901028623eabe97a7bd611627200d4a3659de4aa'
files=[["annotation-caret-ink.pdf","6218ca235580d1975474c979e0128c2d"],["annotation-ink-without-appearance.pdf","eb06ad4ac260060082ef86435a2feed5"],["annotation-text-without-popup.pdf","7c2d241babe00139e34b9f8369a909eb"],["annotation-underline.pdf","c24b3aba771de52f9bac25e854c39458"],["annotation-underline-without-appearance.pdf","dd5be5e9a8e6bdbf67c175ca170f7cb7"],["annotation-line-without-appearance-empty-Rect.pdf","65f2d3ef80acfea637718c3fc66043b7"],["annotation-strikeout.pdf","6624e6b5bedd2f2855b6ab12bbf93c57"],["annotation-strikeout-without-appearance.pdf","1dc751ab83e8deb3094bfc580289b097"],["annotation-squiggly.pdf","38661e731ac6c525af5894d2d20c6e71"],["annotation-squiggly-without-appearance.pdf","6546f22a06a5e51d0e835c677cdbc705"],["annotation-highlight.pdf","e13e198e3a69c32dc9ebdc704d3105e1"],["annotation-highlight-without-appearance.pdf","a1f2811324fa1ff0c9f1778697413dad"],["annotation-freetext.pdf","6ca19ce632ead3aed08f22e588510e2f"],["annotation-line.pdf","fde60608be2748f10fb6522cba425ca1"],["annotation-line-without-appearance.pdf","1f60935b2a7719ce40616af60fc308a2"],["annotation-square-circle.pdf","cfd3c302f68d61e1d55ed9c7896046c3"],["annotation-square-circle-without-appearance.pdf","5b2a5e1e918137993d26a0cd8b0947f6"],["annotation-stamp.pdf","0a04d7ce1ad103cb3c033d26855d6ec7"],["annotation-polyline-polygon.pdf","e68611602f58c8ca70cc40575ba3b04e"],["annotation-polyline-polygon-without-appearance.pdf","b776937148e9f7c4de6bea552e23b92f"],["highlight.pdf","74671e2d9541931a606e886114bf3efa"],["stamps.pdf","0f8e16d204d4863be159f77aa8045938"],["inks_basic.pdf","2615610de59b4849993dcc2614ebb266"],["highlights.pdf","55c12c918f3e2253b39b42075cb38205"]]
folder=DATA/'mozilla'
def stage():
    folder.mkdir(exist_ok=True)
    details={}
    for f,md in files:
        assert re.fullmatch(r'[a-zA-Z0-9_.-]+\.pdf',f)
        url='https://raw.githubusercontent.com/mozilla/pdf.js/'+rev+'/test/pdfs/'+f
        p=folder/f
        if not p.exists():
            time.sleep(.75)
            try:
                with urlopen(Request(url,headers={'User-Agent':'PageFerry/0.5 regression audit'}),timeout=33)as resp:
                    b=resp.read(8000000)
                assert b'%PDF' in b[:500]and len(b)<8000000
                if hashlib.md5(b).hexdigest()!=md:raise ValueError('Fixture differs from test manifest')
                p.write_bytes(b)
            except HTTPError as e:
                print(f,'HTTP',e.code,flush=True)
                if e.code in(429,403):break
                continue
            except Exception as e:
                print(f,type(e).__name__,flush=True)
                continue
        with fitz.open(p)as doc:
            det=Counter(a.type[1]for pg in doc for a in pg.annots())
            details[f]=dict(pages=len(doc),marks=dict(det),sha256=digest(p.read_bytes()))
            print(f,len(doc),dict(det),flush=True)
    (folder/'index.json').write_text(json.dumps(details,indent=2))
if __name__=='__main__':stage()
