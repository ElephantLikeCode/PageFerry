"""Prepare Zoom-independent character rectangles and native-style annotations
from two PDFs ONLY, without consulting the targets. Never touches Zotero."""
import fitz,re
from collections import Counter
from math import isclose
def transform(rect,inv):
    return [round(x,4) for x in fitz.Rect(rect)*inv]
def stream(p):
    inv=~p.transformation_matrix
    chars=[]
    for b in p.get_text("rawdict",flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        for line in b.get("lines",[]):
            start=len(chars)
            for span in line['spans']:
                for g in span["chars"]:
                    if g['c'].isspace():
                        if len(chars)>start:chars[-1]["spaceAfter"]=True
                        continue
                    rect=transform(g['bbox'],inv)
                    row={"c":g['c'],"rect":rect}
                    if not isclose(line['dir'][0],1,abs_tol=.001):row["diagonal"]=True
                    chars.append(row)
            if len(chars)>start:
                chars[-1]["lineBreakAfter"]=True
    view=p.rect*p.derotation_matrix
    return dict(index=p.number,label=str(p.number+1),viewBox=transform(view,inv),chars=chars)
def parse_old(p,page):
    inv=~p.transformation_matrix
    for j,a in enumerate(p.annots()):
        t=a.type[1].lower()
        if t not in ['highlight','underline']:continue
        v=a.vertices
        rects=[transform(fitz.Quad(v[i:i+4]).rect,inv) for i in range(0,len(v),4)]
        text=""
        for g in page["chars"]:
            x1,y1,x2,y2=g["rect"];x,y=(x1+x2)/2,(y1+y2)/2
            if any(l<=x<=r and b<=y<=h for l,b,r,h in rects):
                text+=g["c"]
                if g.get("spaceAfter") or g.get("lineBreakAfter"):text+=" "
        body=a.info['content'].strip()
        yield dict(key=body if re.fullmatch(r'case-\d{4}',body) else 'item-%03d-%03d'%(p.number,j),
                   type=t,text=text.strip(),comment=body,color="#ffff00",tags=[],external=False,
                   position={"pageIndex":p.number,"rects":rects},fingerprint=f"{p.number}-{j}")
