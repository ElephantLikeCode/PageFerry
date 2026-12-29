"""Check local OCR layer serialization. Original image hash and coordinates must not change."""
from ocr_models import models
import fitz,os,re,json,time,hashlib
from pathlib import Path
base=Path(__file__).resolve().parent
lang='eng+fra+deu'
zoom=300
def invisible(p,dest):
    px=p.get_pixmap(dpi=zoom,alpha=False,colorspace=fitz.csRGB,annots=False)
    buf=px.pdfocr_tobytes(language=lang,tessdata=str(dest))
    with fitz.open(stream=buf,filetype='pdf')as layer:
        q=layer[0];b=q.read_contents()
        # Use the text stream generated locally. Discard the redundant
        # picture. This preserves the image bytes in either input.
        assert b.count(b'BT')>=1 and b.count(b'3 Tr')>=1 and b.count(b'ET')>=1
        hidden=b[b.index(b'BT'):]
        assert b'Do'not in hidden
        x=q.get_contents()
        assert len(x)==1
        layer.update_stream(x[0],hidden)
        layer.xref_set_key(q.xref,"Resources/XObject","null")
        layers=layer.tobytes(garbage=4,deflate=True,no_new_id=True)
        assert len(layers)<4000000
        n=len(q.get_text('words'))
    return layers,n
def layer(p,buf):
    before=p.get_pixmap(annots=False).samples
    with fitz.open(stream=buf,filetype='pdf')as d:
        assert not d[0].get_images()
        p.show_pdf_page(p.rect,d,0,keep_proportion=False,overlay=False)
    assert p.get_pixmap(annots=False).samples==before
    return len(p.get_text('words'))
if __name__=='__main__':
    dest=models()
    for k in ('oc00','oc01'):
        with fitz.open(base/'scans'/'pairs'/(k+'-reorder')/'old.pdf')as doc:
            for i,page in enumerate(doc):
                then=time.monotonic()
                data,n=invisible(page,dest)
                print(k,i,n,layer(page,data),len(data),round(time.monotonic()-then,2),flush=True)
