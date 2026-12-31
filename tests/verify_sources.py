"""Check the characters physically touched by each native highlight in both engines."""
from pathlib import Path
import ctypes,sys
import fitz
import pypdfium2 as pdfium
api=pdfium.raw
notes=["检查这张照片里能不能读到水位。","请审稿人核对这本潮汐表的年份。"]
quotes=["the enamel gauge below the steps","Tide Tables for the Lower Reach"]
def compact(s):
    return ''.join(s.split())
def contents(a):
    size=api.FPDFAnnot_GetStringValue(a,b'Contents',None,0)
    assert 2<=size<=4096 and size%2==0
    data=(ctypes.c_ushort*(size//2))()
    assert api.FPDFAnnot_GetStringValue(a,b'Contents',data,size)==size
    raw=bytes(data).decode('utf-16-le')
    assert raw.endswith('\x00')
    return raw[:-1]
def independent(path,n):
    with pdfium.PdfDocument(path)as doc:
        assert len(doc)==2
        for j in range(2):
            page=doc[j]
            seen=0
            try:
                for i in range(api.FPDFPage_GetAnnotCount(page)):
                    a=api.FPDFPage_GetAnnot(page,i)
                    assert a
                    try:
                        kind=api.FPDFAnnot_GetSubtype(a)
                        if kind==api.FPDF_ANNOT_POPUP:continue
                        assert kind==api.FPDF_ANNOT_HIGHLIGHT and api.FPDFAnnot_CountAttachmentPoints(a)==1
                        assert contents(a)==notes[j]
                        q=api.FS_QUADPOINTSF()
                        assert api.FPDFAnnot_GetAttachmentPoints(a,0,ctypes.byref(q))
                        xx=[q.x1,q.x2,q.x3,q.x4];yy=[q.y1,q.y2,q.y3,q.y4]
                        text=page.get_textpage()
                        cells=[]
                        try:
                            for m in range(text.count_chars()):
                                l,b,r,t=text.get_charbox(m,loose=True)
                                if min(xx)<=(l+r)/2<max(xx) and min(yy)<(t+b)/2<=max(yy):
                                    cells.append(chr(api.FPDFText_GetUnicode(text,m)))
                            assert compact(''.join(cells))==compact(quotes[j])
                            seen+=1
                        finally:text.close()
                    finally:api.FPDFPage_CloseAnnot(a)
            finally:page.close()
            assert seen==int(j<n)
def validate(f,pair,n):
    with fitz.open(f)as doc,fitz.open(pair)as original:
        assert len(doc)==len(original)==2
        for i,p in enumerate(doc):
            assert p.get_text()==original[i].get_text()
            ann=list(p.annots())
            assert len(ann)==int(i<n)
            if not ann:continue
            a=ann[0]
            assert a.type[1]=='Highlight'and a.info['content']==notes[i]
            points=a.vertices
            assert len(points)==4
            box=fitz.Rect(points[0],points[3])
            grid=p.get_text('rawdict',flags=0)['blocks']
            letters=[]
            for b in grid:
                for l in b.get('lines',[]):
                    for s in l['spans']:
                        for c in s['chars']:
                            x,y,r,t=c['bbox']
                            if fitz.Point((x+r)/2,(y+t)/2)in box:letters.append(c['c'])
            assert compact(''.join(letters))==compact(quotes[i])
    independent(f,n)
if __name__=='__main__':
    assert __debug__
    here=Path(sys.argv[1])if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'qa/reviewer-lists'
    files=set();total=0
    for key in ('RQ','QR','QQ','RR'):
        before=here/(key+'-old.pdf');after=here/(key+'-new.pdf')
        validate(before,before,2);validate(after,after,0)
        with fitz.open(before)as a,fitz.open(after)as b:
            for doc,q in zip((a,b),key,strict=True):
                s=doc[1].get_text()
                assert s.index('Author response:'if q=='Q'else'Public Reviews:')<s.index('Reviewer #2')<s.index('References:')<s.index(quotes[1])
        for width in (1360,375,768,320):
            change=key[0]!=key[1]
            if not change and width in (768,320):continue
            for suffix in ['Source-auto']+(['Source-manual']if change else[])+(['Abstract-auto']if width in (1360,375)else[]):
                target=here/f'{key}-{width}-{suffix}.pdf'
                n=1 if suffix=='Source-auto'and change else 2
                validate(target,after,n);files.add(target);total+=n
    assert len(files)==28 and total==48
    print('Verified 28 PDF copies and 48 native highlights in two engines, plus all eight inputs.')
