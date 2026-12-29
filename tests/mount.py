"""Small graphic handouts and pen marks for checking scaled transfers.
All diagrams and writing in these exercises are synthetic.
"""
from pathlib import Path
import sys,math,zipfile,hashlib,fitz
work=Path("qa/mount")
work.mkdir(parents=True,exist_ok=True)
W,H=480,340
ink=(.12,.22,.19)
leaf=(.18,.42,.30)
gold=(.73,.38,.11)
blue=(.03,.24,.75)
rows=[
("PUFFIN GRASS","The narrow leaves bend towards the river.","Trace the curve of the last blade.",21,42),
("RED SORREL","The paired leaves emerge just above the stone.","Compare the lobes on either side.",37,18),
("STAR SEDGE","The seed heads form a loose cluster near the path.","Measure the angle of the outer stem.",51,27)]
def art(d,i,variant=None):
    p=d.new_page(width=W,height=H)
    title,sub,hint,days,height=rows[i]
    def put(x,y,z,s=10,c=ink,f="helv"):
        p.insert_text((x,y),z,fontname=f,fontsize=s,color=c)
    def line(a,b,c=leaf,w=.8):
        p.draw_line(a,b,color=c,width=w)
    put(26,32,"RIVER WALK       /       STUDY "+str(i+1).zfill(2),9,leaf,"hebo")
    put(391,32,"BOTANY",9,leaf,"hebo")
    line((26,44),(454,44),ink,1)
    put(26,89,title,23,ink,"tiro")
    put(26,123,sub,10)
    put(26,149,hint,10)
    put(26,201,"OBSERVATION",8,leaf,"hebo")
    put(26,227,f"Day {days}     /     Height {height+(1 if variant=='digit'else 0)} cm",14,ink,"tiro")
    line((26,286),(454,286))
    put(26,310,"Notes for the autumn field class",10)
    put(407,310,"Plate "+str(i+1),10)
    for a in range(7):line((307,256-a*29),(315,256-a*29),gold)
    line((311,82),(311,256),gold)
    for j in range(6):
        x=376+(-1)**j*(14+j*6)
        y=75+16*((j+i*3)%6)
        pts=[(376+(x-376)*math.sin(t/12),256+(y-256)*t/18)for t in range(19)]
        p.draw_polyline(pts,color=leaf,width=1.4)
        for h in (5,9,13):
            x1,y1=pts[h];cx=x1+(-1)**j*(11+2*i)
            p.draw_polyline([(x1,y1),(cx,y1-15),(cx-2,y1-7),(x1,y1)],fill=leaf,color=leaf,width=.5)
        p.draw_circle((x,y),2+i,color=gold,fill=gold)
    if variant=="pixel":p.draw_rect((361,231,361.5,231.5),color=None,fill=gold)
    return p
def notes(p,i):
    for k,strokes in enumerate([
        [[(27,153),(85,155),(136,152),(182,154)],[(128,236),(153,237)]],
        [[(347,104),(333,117),(340,147),(387,159),(428,127),(417,101),(365,87),(347,104)]],
        [[(411,183),(444,202),(439,186)],[(444,202),(426,205)]]]):
        a=p.add_ink_annot(strokes)
        a.set_border(width=1.6+k*.7)
        a.set_colors(stroke=blue if k!=1 else (.85,.16,.11))
        a.set_info(title="River study",content=f"plant-{i+1}-{k+1}")
        a.set_opacity(.72 if k==1 else 1)
        a.update()
def save(d,k):
    f=work/(k+".pdf")
    f.write_bytes(d.tobytes(deflate=True,garbage=3,no_new_id=True))
def wrap(page,seq):
    d=page.parent
    x=d.get_new_xref()
    d.update_object(x,"<<>>")
    d.update_stream(x,seq)
    page.set_contents(x)
def direct(dst,i,src,s,x,y,w,h):
    dst.insert_pdf(src,from_page=i,to_page=i,annots=False,links=False)
    p=dst[-1]
    p.set_mediabox((0,0,w,h))
    wrap(p,(f"q\n{s} 0 0 {s} {x} {h-y-s*H} cm\n").encode()+src[i].read_contents()+b"\nQ")
    return p
def build():
    with fitz.open()as old:
        for i in range(3):notes(art(old,i),i)
        save(old,"book")
    with fitz.open()as d:
        for i in range(3):art(d,i)
        save(d,"plain")
    positive=["shrink","shift","grow","direct","new-paper"]
    negative=["digit","pixel","twin","same-twin","nonuniform","crop","cut","edge","tiny","rotation","margin","stamp","pen","clip","occlude","changed-font","annotation","dynamic"]
    print("positive and negative conditions",len(positive),len(negative))
    for k in positive+negative:
        with fitz.open()as doc,fitz.open()as clean:
            for i in range(3):art(clean,i,k if i==1 else None)
            cover=doc.new_page(width=500,height=480)
            cover.insert_text((40,111),"Field notes   /   Autumn",fontsize=25,fontname="tiro")
            for i in [2,1,0]:
                s,x,y,w,h=transform(k,i)
                active=i==1
                if k=="direct" or (active and k=="dynamic"):
                    p=direct(doc,i,clean,s,x,y,w,h)
                    if k=="dynamic":doc.xref_set_key(p.xref,"Dur","2")
                    continue
                if active and k=="same-twin":
                    doc.insert_pdf(clean,from_page=i,to_page=i)
                p=doc.new_page(width=w,height=h)
                box=fitz.Rect(x,y,x+s*W,y+s*H)
                clip=None
                if active and k=="crop":clip=(12,12,458,328)
                if active and k=="cut":box.x1+=2
                if active and k=="nonuniform":box.y1+=8
                if active and k=="changed-font":
                    # An earlier page can already have imported its shared
                    # font. Give the modified object a separate source PDF.
                    with fitz.open()as other:
                        p0=art(other,i)
                        key=next(x[0]for x in p0.get_fonts()if x[3]=="Helvetica")
                        other.xref_set_key(key,"BaseFont","/Helvetica-Oblique")
                        f=p.show_pdf_page(box,other,0,keep_proportion=False)
                    assert any(x[3]=="Helvetica-Oblique"for x in p.get_fonts())
                else:f=p.show_pdf_page(box,clean,i,keep_proportion=False,clip=clip)
                if not active:continue
                if k=="twin":
                    other=doc.new_page(width=w+70,height=h)
                    other.show_pdf_page(box,clean,i)
                if k=="stamp":p.add_stamp_annot((20,20,130,69))
                if k=="pen":notes(p,1)
                if k=="clip":doc.xref_set_key(f,"BBox","[0 0 479.99 340]")
                if k=="rotation":p.set_rotation(180)
                if k=="margin":p.insert_text((28,25),"replacement")
                if k=="occlude":p.draw_rect((92,145,154,186),fill=(1,1,1))
                if k=="annotation":p.add_text_annot((191,186),"Margin")
            save(doc,k)
def transform(k,i):
    if k=="shift":return 1,33,84,601,489
    if k=="direct":return .75,28,26,534,392
    if k=="grow":return 1.25,48,37,694,510
    if k=="new-paper":return 1,0,0,552,396
    if k=="tiny"and i==1:return .25,61,84,512,440
    if k=="edge"and i==1:return 1,-3,54,500,420
    return .8,38,56,480,414

def shape(p):
    return (tuple(p.rect),tuple(p.mediabox),tuple(p.cropbox),p.rotation,p.get_text(),
            hashlib.sha256(p.get_pixmap(annots=False).samples).digest())
def outlines(p):
    for a in p.annots():
        if a.type[1]!="Ink":continue
        yield a.info["content"],a
def assert_pens(orig,dst,x,y,s):
    expected=dict(outlines(orig));got=dict(outlines(dst))
    assert set(got)==set(expected)and len(expected)==3
    for label,t in expected.items():
        u=got[label]
        assert t.info["title"]==u.info["title"]and t.info["content"]==u.info["content"]
        def point(a,b):
            assert abs(a[0]*s+x-b[0])<.02 and abs(a[1]*s+y-b[1])<.02,(a,b)
        assert len(t.vertices)==len(u.vertices)
        for a,b in zip(t.vertices,u.vertices):
            assert len(a)==len(b)>0
            for m,n in zip(a,b):point(m,n)
        point(t.rect.tl,u.rect.tl);point(t.rect.br,u.rect.br)
        assert abs(t.border["width"]*s-u.border["width"])<.005
        opacity=lambda v:v.opacity if v.opacity>=0 else 1
        assert abs(opacity(u)-opacity(t))<.002
        assert max(abs(a-b)for a,b in zip(t.colors["stroke"],u.colors["stroke"]))<.002
        assert dst.parent.xref_get_key(u.xref,"AP")[0]=="dict"
        pix=u.get_pixmap(alpha=True)
        assert max(pix.samples[3::4])>=130,label
    # Compare separately rendered strokes after accounting for all
    # scaling and offsets. Boundaries are deliberately inside the paper.
    import numpy as np
    def mask(p,mat):
        def snap(flag):
            img=p.get_pixmap(annots=flag,matrix=mat)
            return np.frombuffer(img.samples,dtype=np.uint8).reshape(img.height,img.width,3).astype(np.int16)
        return np.max(np.abs(snap(False)-snap(True)),axis=2)>30
    a=mask(orig,fitz.Matrix(2*s,2*s))
    b=mask(dst,fitz.Matrix(2,2))
    l,t=round(2*x),round(2*y)
    test=b[t:t+a.shape[0],l:l+a.shape[1]]
    iou=np.count_nonzero(test&a)/max(1,np.count_nonzero(test|a))
    assert iou>.96 and test.sum()==b.sum(),iou
    return iou
positive=["shrink","shift","grow","direct","new-paper"]
negative=["digit","pixel","twin","same-twin","nonuniform","crop","cut","edge","tiny","rotation",
          "margin","stamp","pen","clip","occlude","changed-font","annotation","dynamic"]
def verify(keys,suffix="-out"):
    scores=[];skips=0
    for k in keys:
        with fitz.open(work/'book.pdf')as old,fitz.open(work/(k+'.pdf'))as target,fitz.open(work/(k+suffix+'.pdf'))as out:
            assert len(target)==len(out)
            for j,(p,q)in enumerate(zip(target,out)):
                assert shape(p)==shape(q)
                i=2 if j==1 else 0 if j==len(out)-1 else 1 if j==2 and k in positive else None
                if i is None:
                    always=lambda z:[(a.type,a.info["title"],a.info["content"],tuple(a.rect))for a in z.annots()]
                    assert always(p)==always(q),(k,j)
                    continue
                s,x,y,w,h=transform(k,i)
                scores.append(assert_pens(old[i],q,x,y,s))
            if k in negative:skips+=3
    print("independently checked",len(keys),"files",len(scores)*3,"annotations",skips,
          "at-risk held","worst pen overlap",round(min(scores),5))
def exercise():
    texts="""页渡　/　野外课的讲义

先放 01，再任选一本新讲义。打开「自动迁移」，开始核对。
前三个目的文件都加了封面并倒排。选 02 可以试试缩小后留出笔记区。
03 增加了页边。04 把图文放大，第二页原来的圈也应随之放大。
05 只改了一处植物高度，06 多了一张同样的纸。遇到后两种情况，第二张旧纸的笔迹应该停下。

请用自己的 PDF 阅读器打开导出的文件，放大检查字下的线和图旁的箭头。
可以试着点选和删除它们。讲义、植物示例和手写标记均为演示创作。
"""
    to=Path('dist/WideMargins.zip')
    with zipfile.ZipFile(to,"w",zipfile.ZIP_DEFLATED,compresslevel=9)as f:
        for k,title in enumerate(["book","shrink","shift","grow","digit","same-twin"]):
            name=f"{k+1:02d}-"+title+".pdf"
            f.writestr(name,(work/(title+".pdf")).read_bytes())
        f.writestr("START.txt",texts.encode("utf8"))
    print(to,to.stat().st_size)
if __name__=="__main__" and len(sys.argv)>1:
    if sys.argv[1]=="check":verify(positive+negative)
    if sys.argv[1]=="exercise":exercise()
    if sys.argv[1]=="ui":verify(["shift","shrink","digit","same-twin"],"-desk")
if __name__=="__main__" and len(sys.argv)==1:build()
