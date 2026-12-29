"""Repeated wording with deleted and copied pages. Extra cases ensure a
font-preserving page edit does not certify ownership on text alone."""
from pathlib import Path
import sys, random, fitz, json
import proofreading as demo
folder = Path("qa/owner")
folder.mkdir(exist_ok=True, parents=True)
def make():
    seq = list(range(len(demo.rooms)))
    random.Random(44051).shuffle(seq)
    for title in ["source","gaps","touched"]:
        src = title=="source"
        with fitz.open() as doc:
            if not src:
                pg=doc.new_page(width=602,height=840)
                pg.insert_text((40,150),"分馆阅览须知　　修订本",fontname="china-s",fontsize=17)
            expected = {}
            for i in (range(len(seq)) if src else
                      [i for i in seq if i%4!=1]+[i for i in reversed(seq) if i%4==2]):
                data = demo.add(doc,i,True)
                if src:continue
                pg=doc[-1]
                for mark in list(pg.annots()):pg.delete_annot(mark)
                if i%4==2:continue
                expected.update(data)
                if title=="touched":
                    # Nearly invisible drawing, replacement content stream
                    # wrapper and pre-existing note invalidate the proof.
                    if i%3==0:pg.draw_line((80,218),(81,219),width=.5)
                    elif i%3==1:pg.wrap_contents();pg.draw_rect((15,75,17,77),width=.5)
                    else:
                        pg.add_text_annot((23,724),"课表")
            if not src:
                (folder/(title+".json")).write_text(json.dumps(expected),encoding="utf-8")
            (folder/(title+".pdf")).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))

def readback():
    for title in ["gaps","touched"]:
        expected=json.loads((folder/(title+".json")).read_bytes())
        seen=set()
        with fitz.open(folder/(title+"-out.pdf")) as doc:
            for pg in doc:
                for m in pg.annots():
                    if m.type[0]==fitz.PDF_ANNOT_TEXT:continue
                    key=m.info["content"].split()[0]
                    assert key in expected and key not in seen and m.info["title"]=="阅览室测试"
                    seen.add(key)
                    x,y=zip(*m.vertices)
                    box=fitz.Rect(min(x),min(y),max(x),max(y))
                    b=fitz.Rect(expected[key]["box"])
                    inter=demo.area(box&b)
                    assert inter/(demo.area(b)+demo.area(box)-inter)>.9
                    assert pg.number==expected[key]["page"]
        if title=="gaps":assert len(seen)==126
        print(title, len(seen),"checked after writing")
if __name__=="__main__":
    readback() if "--check" in sys.argv else make()
