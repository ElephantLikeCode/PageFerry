"""Reopen the three fictional catalogue pages and the exported annotations.

Run after tests/folio-anchors.mjs. Requires PyMuPDF and pypdfium2. The
reopened copies must have the same text as the revision on every page.
"""
from pathlib import Path
import ctypes
import sys
import fitz
import pypdfium2 as pdfium

sys.path.insert(0,str(Path(__file__).resolve().parent/'benchmark'))
from folio_pdfium import Glyphs,normalized
api=pdfium.raw
BLUE="这是九月借来的蓝罐。请查入藏卡，别抄前一页的展签。"
BOTTLE="展出前先在展签上写好借展日期。"
def check_fitz(file):
    marks=[]
    with fitz.open(file) as doc:
        assert len(doc)==3 and not doc.is_encrypted
        pages=[p.get_text()for p in doc]
        for p in doc:
            for a in p.annots():
                assert a.type[1]=='Highlight'
                pts=a.vertices
                assert len(pts)in (4,8)
                ranges=[fitz.Quad(pts[i:i+4]).rect for i in range(0,len(pts),4)]
                text=''
                for block in p.get_text("rawdict",flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
                    for line in block['lines']:
                        for span in line["spans"]:
                            for ch in span['chars']:
                                x,y,r,b=ch['bbox']
                                if any((x+r)*.5>=q.x0 and (x+r)*.5<q.x1 and (y+b)*.5>=q.y0 and (y+b)*.5<q.y1 for q in ranges):
                                    text+=ch['c']
                marks.append((p.number+1,normalized(text),a.info['content'],len(ranges)))
    return marks,pages
def check_pdfium(file):
    marks=[]
    with pdfium.PdfDocument(file) as doc:
        assert len(doc)==3
        for k in range(len(doc)):
            p=doc[k]
            try:
                grid=Glyphs(p)
                for i in range(api.FPDFPage_GetAnnotCount(p)):
                    a=api.FPDFPage_GetAnnot(p,i)
                    try:
                        t=api.FPDFAnnot_GetSubtype(a)
                        if t==api.FPDF_ANNOT_POPUP:
                            continue
                        assert t==api.FPDF_ANNOT_HIGHLIGHT
                        length=api.FPDFAnnot_GetStringValue(a,b"Contents",None,0)
                        assert 0<length<=512 and length%2==0
                        raw=(ctypes.c_ushort*(length//2))()
                        assert api.FPDFAnnot_GetStringValue(a,b"Contents",raw,length)==length
                        body=bytes(raw).decode('utf-16le')
                        assert body[-1]=="\0"
                        rects=[]
                        for j in range(api.FPDFAnnot_CountAttachmentPoints(a)):
                            q=api.FS_QUADPOINTSF()
                            assert api.FPDFAnnot_GetAttachmentPoints(a,j,ctypes.byref(q))
                            xs=[q.x1,q.x2,q.x3,q.x4];ys=[q.y1,q.y2,q.y3,q.y4]
                            rects.append((min(xs),min(ys),max(xs),max(ys)))
                        _,text,_=grid.covered(rects)
                        marks.append((k+1,text,body[:-1],len(rects)))
                    finally:
                        api.FPDFPage_CloseAnnot(a)
            finally:
                p.close()
    return marks
def verify(path,roles):
    first,pages=check_fitz(path)
    second=check_pdfium(path)
    assert first==second==roles,(path.name,first,second)
    return pages
def triplet(a,b,samples,reverse=False):
    word="Bristol-glazed"
    n=1 if reverse else 2
    before=verify(a,[(2,word,BLUE,n),(3,word,BOTTLE,n)])
    after=verify(b,[])
    assert 'must display' in before[2] and 'must not display' in after[2]
    for sample in samples:
        result=verify(sample,[(2,word,BLUE,3-n)])
        assert result==after
    return len(samples)
if __name__=="__main__":
    assert __debug__
    folder=Path(__file__).resolve().parents[1]/'qa/anchors'
    for mode,reverse in [('normal',False),('reverse',True)]:
        returned=list(folder.glob('file-'+mode+'-*.pdf'))
        if not reverse:
            returned.extend(folder.glob('read-*.pdf'))
            returned.extend(folder.glob('group-*.pdf'))
        assert len(returned)==(1 if reverse else 9)
        number=triplet(folder/(mode+'-0.pdf'),folder/(mode+'-1.pdf'),returned,reverse)
        print(mode,number,'verified exports',flush=True)
