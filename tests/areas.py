"""Non-contiguous PDF stream, two visual columns. No source annotation text can help placement."""
from pathlib import Path
import fitz,sys,json
from shuffle import lines,under
f=Path("qa/areas")
f.mkdir(exist_ok=True,parents=True)
def create():
    with fitz.open() as doc:
        p=doc.new_page(width=480,height=560)
        p.insert_text((36,100),"Sunday evening walk by the lighthouse.",fontsize=16)
        a=p.add_highlight_annot(p.search_for("Sunday evening walk"))
        a.set_info(content="Keep the two observations together.",title="Maya")
        a.update()
        doc.save(f/"old.pdf")
    with fitz.open()as doc:
        p=doc.new_page(width=480,height=560)
        p.insert_text((37,46),"Harbour notes",fontname="tiro",fontsize=22,color=(.12,.22,.36))
        p.draw_line((36,63),(437,63),color=(.13,.22,.35),width=.65)
        for j,(l,r)in enumerate([("Gulls","Ferries"),("return","leave"),("at dusk.","at noon.")]):
            p.insert_text((42,116+50*j),l,fontsize=18)
            p.insert_text((265,116+50*j),r,fontsize=18)
        p.draw_line((241,86),(241,240),color=(.66,.70,.73),width=.65)
        p=doc.new_page(width=480,height=560)
        p.insert_text((39,55),"Table 3: Harbour depth, in metres",fontsize=15)
        for j,(l,r)in enumerate([("behind","every"),("the pier.","morning.")]):
            p.insert_text((42,116+50*j),l,fontsize=18)
            p.insert_text((265,116+50*j),r,fontsize=18)
        doc.save(f/"new.pdf")
def check():
    for key in ["mobile","desktop"]:
        with fitz.open(f/(key+".pdf"))as doc:
            p=doc[0]
            a,=p.annots()
            assert a.type[1]=="Highlight" and a.info["content"]=="Keep the two observations together."
            assert a.info["title"]=="Maya"
            rects=[fitz.Quad(a.vertices[i:i+4]).rect for i in range(0,len(a.vertices),4)]
            text=lines(p)
            selected=''.join(text[i][1][j][0]for i,j in under(text,rects))
            assert selected=="Gullsreturnatdusk.",(key,selected)
            assert all(rect.x1<240 for rect in rects)
            p=doc[1];assert not list(p.annots())
            print(key,len(rects),"quads, only column one, name, body and every covered glyph verified.")
        with fitz.open(f/(key+"-two.pdf"))as doc:
            assert len(doc)==2
            for i,p in enumerate(doc):
                a,=list(p.annots())
                assert a.type[1]=='Highlight'
                assert a.info["content"]==("Keep the two observations together." if i==0 else "")
                assert a.info["title"]=="Maya"
                boxes=[fitz.Quad(a.vertices[j:j+4]).rect for j in range(0,len(a.vertices),4)]
                glyphs=lines(p)
                picked="".join(glyphs[j][1][k][0]for j,k in under(glyphs,boxes))
                assert picked==["Gullsreturnatdusk.","behindthepier."][i],(key,i,picked)
                assert all(x.x1<240 for x in boxes)
            print(key,"both pages, exact glyphs, one comment.")
if __name__=="__main__":
    if "--check" in sys.argv:check()
    else:create()
