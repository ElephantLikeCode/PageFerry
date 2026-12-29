"""Stress a single progressive image page with real PDF image optimization.
File names, review labels and expected outcomes never enter the matcher."""
from pathlib import Path
import fitz, io, random, sys
from PIL import Image, ImageDraw, ImageChops
folder=Path("qa/progressive")
folder.mkdir(exist_ok=True,parents=True)
w,h=831,1103
def picture(edit=False):
    grey=Image.frombytes("L",(w,h),random.Random(55905).randbytes(w*h))
    texture=grey.point(lambda s:220+s*35//255)
    im=Image.merge("RGB",(texture,texture,texture))
    g=ImageDraw.Draw(im)
    for i in range(24):
        g.rectangle((80,74+i*39,760-117*(i%4),81+i*39),fill="#17243a")
    for i in range(40):
        x=48+(i%9)*78
        y=89+(i//9)*114
        g.ellipse((x,y,x+18,y+19),fill="#92881b")
    if edit:g.rectangle((733,1021,743,1026),fill="#1d2a3b")
    data=io.BytesIO();im.save(data,"JPEG",quality=94,subsampling=0)
    return data.getvalue()
def draw(doc,src,old,change):
    pg=doc.new_page(width=498,height=664)
    pg.insert_image(pg.rect,stream=src,keep_proportion=False)
    if old:
        for i in range(5):
            m=pg.add_highlight_annot(fitz.Rect(48,44+i*23,195,53+i*23))
            m.set_info(content="Margin %d"%i,title="Desk")
            m.update()
    if change=="stamp":pg.draw_rect((91,43,126,54),color=(1,0,0))
    if change=="note":pg.add_text_annot((150,260),"Existing")
    if change=="crop":pg.set_cropbox(fitz.Rect(.12,.12,498,664))
    if change=="rotation":pg.set_rotation(90)
def build():
    src=picture()
    for tag in ["old","normal","copy","remote","note","crop","rotation","stamp","shift","coarse","cover","clone"]:
        with fitz.open()as doc:
            if tag=="cover":
                p=doc.new_page()
                p.insert_text((70,50),"Cover")
            draw(doc,picture(True) if tag=="remote"else src,tag=="old",tag)
            if tag=="clone":draw(doc,src,False,tag)
            if tag not in ("old","copy"):
                doc.rewrite_images(quality=48 if tag=="coarse"else 72)
            if tag=="shift":
                pg=doc[0]
                k=pg.get_contents()[0]
                s=doc.xref_stream(k)
                new=s.replace(b" 0 0 cm",b" 0 0.00001 cm")
                assert new!=s
                doc.update_stream(k,new)
            i=doc[-1].get_images()[0][0]
            data=doc.xref_stream_raw(i)
            if tag in ("normal","remote","cover","coarse"):
                assert data!=src and data[158:160]==b"\xff\xc2",tag
            if tag=="normal":
                (folder/"small.jpg").write_bytes(data)
                (folder/"large.jpg").write_bytes(src)
            dest=folder/(tag+".pdf")
            dest.write_bytes(doc.tobytes(garbage=3,no_new_id=True,deflate=True))
    print("progressive input",len(src),(folder/"small.jpg").stat().st_size)
def check():
    with fitz.open(folder/"old.pdf")as reference:
        p=reference[0]
        notes={m.info['content']:m.vertices for m in p.annots()}
    for tag,i in [("copy",0),("normal",0),("cover",1)]:
        with fitz.open(folder/(tag+"-out.pdf"))as doc,fitz.open(folder/(tag+".pdf"))as src:
            assert len(doc)==len(src)
            for k,p in enumerate(doc):
                assert p.get_pixmap(annots=False).samples==src[k].get_pixmap(annots=False).samples
                ann=list(p.annots())
                if k!=i:assert not ann;continue
                assert len(ann)==5
                assert {m.info["content"]for m in ann}==set(notes)
                for m in ann:
                    assert m.info["title"]=="Desk" and m.type[1]=="Highlight"
                    for u,v in zip(m.vertices,notes[m.info['content']],strict=True):
                        assert abs(u[0]-v[0])<.01 and abs(u[1]-v[1])<.01
    print("15 notes, all comments, vertices and backgrounds verified")
if __name__=="__main__":check()if "--check"in sys.argv else build()
