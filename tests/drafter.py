"""Original gouache workbench sheets. No input documents or fonts required.
Create positive and counterfactual revisions. A second PDF library then reads
the actual downloaded files, including each point and each stroke width.
"""
from pathlib import Path
import fitz,math,zipfile,sys
import numpy as np
base=Path("qa/drafter")
base.mkdir(exist_ok=True,parents=True)
w,h=600,400
ink=(.105,.235,.302)
slate=(.28,.415,.46)
tint=(.78,.86,.855)
paper=(.98,.98,.95)
ochre=(.79,.44,.22)
line=(.16,.31,.92)
red=(.90,.12,.26)
names=[
 ("A shallow drawer","BASE","A dry fit before routing the channel prevents a twisted face.","Check the bottom edge against a straight stick.",130),
 ("The rail joint","JOINT","Turn the pair together and check clearance at the shoulders.","Keep the second tenon clear of the outer face.",88),
 ("Hanging cleat","WALL","Set the two halves back to back on the bench before hanging.","Mark a centre line for each recessed screw.",240)]
notes=["Check this length","Allow for the saw cut","Leave the shoulder intact","Use the inside face","Match both angles","Check the margin"]
positive=["inset","quarter","half","left","outset","margin"]
negative=["digit","small-change","mask","twin","flat-twin","turn-twin","close-twin",
          "nonuniform","crop","stamp","pen","overlay","note","tilt","part-turn","tiny",
          "font","turn-digit","turn-line","turn-stamp","turn-note","turn-crop","turn-twin2","turn-half"]
repeat=["twin","flat-twin","turn-twin","close-twin","turn-twin2","turn-half"]
def shapeFile(key):
    return base/(key+".pdf")
def title(p,x,y,msg,size=9,color=ink,font="helv"):
    p.insert_text((x,y),msg,fontname=font,color=color,fontsize=size)
def hair(p,a,b,c=slate,width=.68):
    p.draw_line(a,b,color=c,width=width)
def wood(p,x,y,dx,dy,deep):
    z=deep*.58
    front=[(x,y),(x+dx,y),(x+dx,y+dy),(x,y+dy)]
    back=[(u+deep,v-z)for u,v in front]
    for pts,fill in [(front,(.965,.91,.73)),([front[0],back[0],back[1],front[1]],(.995,.963,.838)),
                     ([front[1],back[1],back[2],front[2]],(.84,.72,.55))]:
        p.draw_polyline(pts+[pts[0]],color=ink,fill=fill,width=.91)
    for a in range(3):
        height=y+6+a*(dy-11)/3
        hair(p,(x+5+a*6,height),(x+dx-6,height+(a%2)*2),(.85,.72,.51),.42)
def sketch(p,i):
    if not i:
        wood(p,293,145,170,23,42)
        wood(p,273,173,31,66,56)
        wood(p,324,205,125,31,54)
        wood(p,446,166,25,58,38)
        wood(p,246,240,189,45,28)
        p.draw_circle((336,263),6,color=ink,width=1,fill=ochre)
    elif i==1:
        wood(p,414,129,68,145,34)
        wood(p,350,196,42,27,21)
        wood(p,246,208,122,51,39)
        p.draw_rect((428,186,455,212),color=ink,fill=ink,width=.8)
        for t in range(4):
            hair(p,(391+t*9,199-t*2),(396+t*9,198-t*2),ochre,1.2)
    else:
        for y,x in [(138,305),(231,246)]:
            wood(p,x,y,168,45,35)
            for j in [x+30,x+136]:
                p.draw_circle((j,y+23),6,color=ink,fill=paper,width=.82)
                hair(p,(j-2,y+25),(j+2,y+21),ink,1.0)
        for j in range(3):hair(p,(345,202+j*9),(345,207+j*9),ochre,1.1)
    for x in (246,516):
        hair(p,(x,287),(x,317))
        hair(p,(x-3,314),(x+3,308),ink,1)
    hair(p,(246,311),(516,311))
def sheet(d,i,k=None):
    head,part,sub,hint,num=names[i]
    if k in ("digit","turn-digit"):num+=1
    p=d.new_page(width=w,height=h)
    p.draw_rect(p.rect,color=None,fill=paper)
    hair(p,(25,44),(575,44),ink,1.02)
    title(p,26,31,"BEECH   /   WORKSHOP  04",10,ink,"hebo")
    title(p,441,31,part+"     -     DETAIL     0"+str(i+1),9,slate,"hebo")
    title(p,26,92,head,25,ink,"tiro")
    title(p,26,118,"EXPLODED VIEW    /    MM",8.5,ochre,"hebo")
    for j,z in enumerate([sub,hint]):
        cut=z.rfind(" ",0,36)
        for e,t in enumerate([z[:cut],z[cut+1:]]):
            title(p,26,157+j*50+e*14,t,10.4)
    hair(p,(26,259),(183,259),slate)
    title(p,26,289,str(num)+"   mm",20,ink,"tiro")
    title(p,26,318,"Reference span",10,slate)
    for x in range(232,567,14):
        for y in range(88,320,14):
            if (x+y)%4==0:hair(p,(x,y),(x+.71,y),tint,.74)
    sketch(p,i)
    hair(p,(25,353),(575,353),ink,.86)
    title(p,26,376,"JOINERY STUDIES      /      Field drawings",9,ink,"hebo")
    title(p,483,376,"Not to scale",9,slate)
    if k in ("small-change","turn-line"):p.draw_circle((422,182),.27,color=ink,fill=ink,width=.1)
    if k=="mask":p.draw_rect((28,263,83,293),color=None,fill=paper)
    # Give the mount parser one complete program instead of many unbalanced
    # split streams. This also keeps the sample small.
    doc=p.parent
    x=doc.get_new_xref();doc.update_object(x,"<<>>");doc.update_stream(x,p.read_contents());p.set_contents(x)
    return p
def edit(p,i):
    dx=i*5
    a=p.add_rect_annot((18,264,125,301))
    b=p.add_circle_annot([(304,231,364,294),(341,170,418,228),(303,131,369,190)][i])
    c=p.add_line_annot((25,224),(125+dx,224))
    d=p.add_line_annot((536,103),(448+dx,178))
    d.set_line_ends(fitz.PDF_ANNOT_LE_NONE,fitz.PDF_ANNOT_LE_OPEN_ARROW)
    e=p.add_polygon_annot([(210,243),(232+dx,270),(277+dx,285),(258+dx,217)])
    f=p.add_polyline_annot([(433+dx,327),(455+dx,310),(494+dx,321),(530+dx,299)])
    for n,obj in enumerate([a,b,c,d,e,f]):
        obj.set_colors(stroke=red if (i+n)%2 else line)
        obj.set_info(title="Beech workshop",content=notes[n]+"   /   "+names[i][1])
        obj.set_border(width=[1.5,2,2.5][n%3],dashes=[4,3]if n==2 else [])
        obj.update()
        if (i+n)%4==3:p.parent.xref_set_key(obj.xref,"AP","null")
def placement(k,i):
    if k in ("quarter","half","left")or i==1 and k.startswith("turn-")and k!="turn-twin":
        return (1,0,0,dict(quarter=90,half=180,left=270).get(k,90))
    return (1 if k=="margin"else 1.25 if k=="outset"else .75,47+i*4,22+i*7,0)
def shifted(doc,d,i,k):
    scale,x,y,r=placement(k,i)
    if r:
        doc.insert_pdf(d,from_page=i,to_page=i)
        p=doc[-1];p.set_rotation(r)
        if k=="turn-crop":p.set_cropbox((0,8,w,h))
    else:
        p=doc.new_page(width=scale*w+113,height=scale*h+77)
        if k=="tiny":scale=.27
        box=fitz.Rect(x,y,x+w*scale,y+h*scale+(11 if k=="nonuniform"else 0))
        clip=(5,0,w,h)if k=="crop"else None
        p.show_pdf_page(box,d,i,keep_proportion=False,clip=clip)
        if k=="tilt"or k=="part-turn":p.set_rotation(180 if k=="tilt"else 90)
        if k=="overlay":p.draw_rect((180,184,214,212),color=ink,fill=(1,1,1))
    if k in ("stamp","turn-stamp"):p.add_stamp_annot((101,75,255,129))
    if k in ("note","turn-note"):p.add_text_annot((83,86),"Newer question")
    if k=="pen":p.add_ink_annot([[(135,161),(160,185)]])
    if k in repeat:
        if k=="twin":shifted(doc,d,i,"inset")
        elif k=="close-twin":
            with fitz.open()as alt:
                sheet(alt,i,"digit");shifted(doc,alt,0,"inset")
        else:
            doc.insert_pdf(d,from_page=i,to_page=i)
            if k!="flat-twin":doc[-1].set_rotation(180 if k=="turn-half"else 90)
def save(doc,k):shapeFile(k).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
def letter(d,p):
    def path(spec,stream=None):
        x=d.get_new_xref();d.update_object(x,spec)
        if stream:d.update_stream(x,stream)
        return x
    char=path("<<>>",b"505 0 0 0 505 600 d1 0 0 m 200 590 l 505 0 l 310 133 l h f")
    face=path(f"<< /Type /Font /Subtype /Type3 /Name /N2 /FontBBox [0 0 505 600] /Filler (012345678901234567890123456789) /FontMatrix [.001 0 0 .001 0 0] /CharProcs << /slip {char} 0 R >> /Encoding << /Type /Encoding /Differences [65 /slip] >> /FirstChar 65 /LastChar 65 /Widths [505] /Resources << >> >>")
    rx=int(d.xref_get_key(p.xref,"Resources")[1].split()[0])
    d.xref_set_key(rx,"Font/N2",f"{face} 0 R")
    x=p.get_contents()[0]
    d.update_stream(x,p.read_contents()+b"\nq 0.8 0.2 0.1 rg BT /N2 15 Tf 545 252 Td (A) Tj ET Q\n")
def precision():
    # Both writers round the same Type3 matrix. The other pair has a
    # one-ULP change, too small to see. Neither string is drawn as text.
    marker=b"/Filler(012345678901234567890123456789)/FontMatrix[.001 0 0 .001 0 0]"
    with fitz.open()as d:
        p=sheet(d,0);letter(d,p)
        with fitz.open()as plain:
            shifted(plain,d,0,"inset")
            save(plain,"normal-grid")
        edit(p,0)
        body=d.tobytes(deflate=True,garbage=3,no_new_id=True)
        assert body.count(marker)==1
        for key,v in [("float-same","0.00100000005"),("float-change","0.00100000015")]:
            part=(f"/FontMatrix[{v} 0 0 {v} 0 0]").encode("ascii")
            # Uncompressed classic xrefs, equal-length replacement.
            # Build both inputs with the same unused zero-length tag.
            clean=body.replace(marker,(b"/Filler()"+part).ljust(len(marker)))
            assert len(clean)==len(body)
            shapeFile(key).write_bytes(clean)
    # No number of equal pixels is sufficient to accept a changed matrix.
    plain=shapeFile("normal-grid").read_bytes()
    assert plain.count(marker)==1
    shapeFile("normal-grid").write_bytes(plain.replace(marker,(b"/Filler()/FontMatrix[.001 0 0 .001 0 0]").ljust(len(marker))))
    for k in ["float-same","float-change","normal-grid"]:
        with fitz.open(shapeFile(k))as f:assert not f.is_repaired and "A"in f[0].get_text()
def build():
    precision()
    with fitz.open()as src:
        for i in range(3):edit(sheet(src,i),i)
        save(src,"workbench")
    for k in positive+negative:
        with fitz.open()as src,fitz.open()as dest:
            for i in range(3):sheet(src,i,k if i==1 else None)
            cover=dest.new_page(width=500,height=360)
            title(cover,33,47,"BEECH   /   FIELD EDITION",11,slate,"hebo")
            hair(cover,(33,64),(467,64),ink)
            title(cover,33,166,"Notes from the bench",30,ink,"tiro")
            title(cover,33,197,"Three studies in joinery",13,slate)
            for i in (2,1,0):
                if i==1 and k=="font":
                    with fitz.open()as v:
                        m=sheet(v,i)
                        x=next(t[0]for t in m.get_fonts()if t[3]=="Helvetica")
                        v.xref_set_key(x,"BaseFont","/Helvetica-Oblique")
                        v.insert_pdf(src,from_page=0,to_page=0,start_at=0)
                        shifted(dest,v,1,k)
                else:shifted(dest,src,i,k if k in positive or i==1 else "inset")
            save(dest,k)
    import json
    (base/"suite.json").write_text(json.dumps(dict(ok=positive,veto=negative,extra=repeat)),encoding="utf8")
    print("made",len(positive),"positive trials,",len(negative),"traps")
def describe(a):return (a.type,a.info["title"],a.info["content"],tuple(a.rect))
def more(p):return [describe(a)for a in p.annots()]
def only(p):return list(p.annots())
def dash(mark):
    # PyMuPDF's border property truncates fractional dash lengths.
    # Look at the serialized PDF dash array in each original/output.
    kind,data=mark.parent.parent.xref_get_key(mark.xref,"BS/D")
    if kind=="null":return []
    assert kind=="array"
    return [float(v)for v in data.strip("[]").split()]
def close(a,b):
    assert len(a)==len(b) and all(abs(x-y)<.015 for x,y in zip(a,b)),(a,b)
def mask(p,s):
    def image(flag):
        img=p.get_pixmap(matrix=fitz.Matrix(s,s),annots=flag)
        return np.frombuffer(img.samples,np.uint8).reshape(img.height,img.width,3).astype(np.int16)
    return np.max(np.abs(image(True)-image(False)),axis=2)>28
def paper_id(p):
    return (tuple(p.rect),p.rotation,p.get_text(),p.get_pixmap(annots=False).digest)
def verify(keys,suffix="-out"):
    scores=[];veto=0
    for k in keys:
        with fitz.open(shapeFile("workbench"))as src,fitz.open(shapeFile(k))as dst,fitz.open(shapeFile(k+suffix))as out:
            assert len(dst)==len(out)
            for j,(a,b)in enumerate(zip(dst,out)):
                assert paper_id(a)==paper_id(b),(k,j)
                i=2 if j==1 else 0 if j==len(out)-1 else 1 if j==2 and k in positive else None
                if i is None:
                    assert more(a)==more(b),(k,j,len(more(b)))
                    continue
                orig=src[i]
                scale,x,y,r=placement(k,i)
                m=fitz.Matrix(scale,0,0,scale,x,y)
                assert r==b.rotation
                new=only(b)
                assert len(new)==6,(k,j,len(new))
                for old in only(orig):
                    [obj]=[v for v in new if v.info["content"]==old.info["content"]]
                    assert old.type==obj.type and obj.info["title"]=="Beech workshop"
                    assert old.line_ends==obj.line_ends
                    close(old.rect*m,obj.rect)
                    assert len(old.vertices or [])==len(obj.vertices or [])
                    for pt,got in zip(old.vertices or [],obj.vertices or []):close(fitz.Point(pt)*m,got)
                    close([old.border["width"]*scale],[obj.border["width"]])
                    close([t*scale for t in dash(old)],dash(obj))
                    close(old.colors["stroke"],obj.colors["stroke"])
                for factor in (2,3):
                    # Opening /Annots first may change the library's cached
                    # synthesized appearance for an object lacking /AP.
                    # Measure a fresh reader at each resolution, before any
                    # annotation traversal, for both sides of every pair.
                    with fitz.open(shapeFile("workbench"))as source,fitz.open(shapeFile(k+suffix))as result:
                        first=np.rot90(mask(source[i],factor*scale),-r//90)
                        second=mask(result[j],factor)
                    xx,yy=int(x*factor),int(y*factor)
                    piece=second[yy:yy+first.shape[0],xx:xx+first.shape[1]]
                    ratio=(first&piece).sum()/(first|piece).sum()
                    assert ratio>.96 and second.sum()==piece.sum(),(k,i,ratio)
                    scores.append(float(ratio))
            veto+=6*int(k in negative)
    print("verified",len(keys),"outputs",len(scores)*3,"drawings",veto,"withheld, minimum overlap",round(min(scores),5))
def exercise():
    msg="""木作课  /  页渡图形练习

先选 01 作为带批注的旧稿。每张图都有 6 个可单独编辑的图形，一共 18 个。
再选 02，新稿加了封面、调换了顺序，还缩小了图纸，旁边留出记录区。
勾选「自动迁移」后，开始核对。点击图形预览，把线条隐藏再打开。下载后可以在阅读器里选中一条箭头，试试它能否移动。

03 把纸张顺时针转了 90 度。04 把图纸放大。两个版本都应该保留 18 个图形。
05 将第二张图上的 88 改成了 89。06 多了一张相同的纸，但比例不同。后两份都应只自动带走 12 个图形。
这些是演示用的原创图稿，不能按图施工。
"""
    target=Path("dist/ShopDrawings.zip")
    target.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(target,"w",zipfile.ZIP_DEFLATED,compresslevel=9)as z:
        for i,k in enumerate(["workbench","inset","quarter","outset","digit","flat-twin"]):
            z.writestr(f"{i+1:02d}-"+k+".pdf",shapeFile(k).read_bytes())
        z.writestr("START.txt",msg.encode("utf8"))
    print(target,target.stat().st_size)
if __name__=="__main__":
    cmd=sys.argv[1]if len(sys.argv)>1 else ""
    if cmd=="check":verify(positive+negative)
    elif cmd=="ui":verify(["inset","quarter","digit","flat-twin"],"-desk")
    elif cmd=="exercise":exercise()
    else:build()
