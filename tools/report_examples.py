"""Render the two fictional exported examples for the report.
Run after test:passage and test:sheets. No folder traversal or user files."""
from pathlib import Path
import fitz
out=Path('docs/v05')
out.mkdir(exist_ok=True)
def make(doc,n,clip,name,minimum):
    page=doc[n]
    assert len(list(page.annots()))>=minimum
    rect=fitz.Rect(*clip)
    assert page.rect.contains(rect)
    pix=page.get_pixmap(matrix=fitz.Matrix(2.1,2.1),clip=rect,alpha=False,annots=True)
    pix.save(out/(name+'.png'))
    print(name,pix.width,pix.height)
with fitz.open('qa/passage/desk.pdf')as page:
    assert len(page)==2 and '盐度' in page[1].get_text()
    make(page,0,(18,118,508,452),'cross-a',1)
    make(page,1,(18,21,508,355),'cross-b',1)
with fitz.open('qa/sheets/moved.pdf')as ink:
    assert len(ink)==5
    make(ink,2,(19,57,551,409),'pens',6)
    make(ink,1,(19,52,551,335),'locations',2)
