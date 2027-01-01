"""Create a fictional six-highlight form and verify a deliberately partial batch."""
from pathlib import Path
from verify_site import mupdf, pdfium
import fitz
import sys

NAMES=["Renée 林","雪","J. Žagar","C. Lin","沈","François"]
NOTES=["Check <File> & Notes","Two versions","A second opinion","原稿不变",
       "保留原话 · Long annotation 🐘 "+("Chapter title ① " * 14).strip(),"Confirm 1 notes"]

def make(folder):
    folder.mkdir(exist_ok=False,parents=True)
    phrases=["first ferry left","mean waiting time","every half hour",
             "one questionnaire","survey response rate","passengers boarding on foot"]
    src=Path(__file__).resolve().parents[1]/"examples/en/harbour-new.pdf"
    with fitz.open(src)as d:
        p=d[0]
        for i,value in enumerate(phrases):
            hits=p.search_for(value,quads=True)
            assert len(hits)==1
            a=p.add_highlight_annot(hits[0])
            a.set_info(title=NAMES[i],content=NOTES[i])
            a.update()
        d.save(folder/"old.pdf",garbage=3,deflate=True)
    with fitz.open(src)as d:
        p=d.new_page(pno=0,width=550,height=732)
        p.insert_text((51,78),"Field notes and observations",fontsize=20)
        d.save(folder/"new.pdf",garbage=3,deflate=True)

def verify(folder):
    original=(folder/"old.pdf").read_bytes()
    layout,empty=mupdf((folder/"new.pdf").read_bytes())
    assert not empty
    before=mupdf(original)[1]
    assert before==pdfium(original)and len(before)==len(NOTES)
    assert {m for _,_,m,_ in before}==set(NOTES)
    expected=sorted((1,w,m,q)for _,w,m,q in before if m!=NOTES[1])
    for lang in ["zh","en"]:
        for width in [320,1280]:
            raw=(folder/f"{lang}-{width}.pdf").read_bytes()
            pages,after=mupdf(raw)
            assert pages==layout
            assert after==pdfium(raw)==expected
    print("4 copies verified. Each includes five marks on the shifted page and excludes the unchecked note.")

if __name__=='__main__':
    if not __debug__:raise SystemExit("Run with Python assertions on")
    {"make":make,"verify":verify}[sys.argv[1]](Path(sys.argv[2]))
