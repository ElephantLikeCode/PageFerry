"""A narrowly recoverable sync flush, with a second geometric witness.
All source fixtures are drawn here. No real documents are shipped.
"""
from pathlib import Path
import fitz, zlib, sys
import pen_caps as caps

base=Path("qa/pen_styles")
base.mkdir(exist_ok=True,parents=True)
good=["smooth","empty_dash","repeat","two","look","tap"]
bad=["control","sample","color","knot","end","bbox","matrix","style","width","jump",
     "naked","inject","shading","filter","check","short","extra","partial","opacity","no_stroke","markup","drag","cap","axis"]
def flush(data):
    c=zlib.compressobj()
    return c.compress(data)+c.flush(zlib.Z_SYNC_FLUSH)

def patch_stream(d,x,body,kind):
    bits=body.encode("ascii")
    data=flush(bits)
    assert data[:2]==b"\x78\x9c" and data[-4:]==b"\0\0\xff\xff"
    if kind=="naked":data=data[2:]
    if kind=="check":data=zlib.compress(bits)[:-4]+b"\0\0\xff\xff"
    if kind=="extra":data=data+b"\n"
    if kind=="short":data=data[:-4]
    if kind=="partial":data=data[:-8]+data[-4:]
    if kind=="filter":data=b"\x78\x9d"+data[2:]
    d.update_stream(x,data,compress=False)
    d.xref_set_key(x,"Filter","/FlateDecode")

def add_ink(d,p,k,kind):
    raw=caps.raw
    left=45+(k%3)*178
    y=510-(k//3)*43
    start=[left,y]
    end=[left+48,y]
    mid=[left+24,y]
    trail=start+[left+12,y+(5 if kind=="sample"else 0)]+mid+[left+36,y]+end
    if kind=="repeat":trail+=end
    flat=[trail]
    if kind in ('tap','drag','cap','axis'):flat.insert(0,[left,y+3]*2)
    if kind=="two":flat.append([left,y-3,left+24,y-3])
    pts=[[(float(a),float(585-b))for a,b in zip(t[::2],t[1::2])]for t in flat]
    ann=p.add_ink_annot(pts)
    x=ann.xref
    ann.set_info(content="pen-"+kind,title="Jetty")
    ann.set_colors(stroke=[.12,.19,.41])
    ann.set_border(width=1)
    ann.update()
    box=[left-8,y-10,left+56,y+11]
    d.xref_set_key(x,"F","4")
    d.xref_set_key(x,"Rect","["+raw(box)+"]")
    d.xref_set_key(x,"C","[.12 .19 .41]")
    d.xref_set_key(x,"BS","<</S /"+("D"if kind=="style"else"S")+"/W "+("2"if kind=="width"else"1")+("/D []"if kind in ("style","empty_dash")else"")+">>")
    if kind=="opacity":d.xref_set_key(x,"CA",".75")
    if kind=="no_stroke":d.xref_set_key(x,"InkList","[[]]")
    if kind=="markup":d.xref_set_key(x,"IT","/FreeHand")
    mat=[1,0,0,1,-box[0],-box[1]+(1 if kind=="matrix"else 0)]
    if kind=="bbox":box[2]+=3
    if kind=="knot":mid[0]+=2
    if kind=="end":end[0]+=2
    rgb=".12 .19 .41"if kind!="color"else".11 .6 .4"
    program=[rgb+" RG",raw(start)+" m",raw([left+8,y+(9 if kind=="control"else 0),left+16,y]+mid)+" c",
             raw([left+32,y,left+40,y]+end)+" c S"]
    if kind in ('tap','drag','cap','axis'):
        a=flat[0][:2];point=[left+(2 if kind=="axis"else 0),y+3]
        other=[left+(4 if kind=="drag"else 0),y+3]
        program[1:1]=["1 J",raw(point)+" m",raw(other)+" l S","2 J"if kind=="cap"else"0 J"]
    if kind=="jump":program[2]="1 1 2 2 3 3 c"
    if kind=="two":program+=[raw(flat[1][:2])+" m "+raw([left+8,y-3,left+16,y-3]+flat[1][2:])+" c S"]
    if kind=="inject":program.append("0 0 30 30 re f")
    if kind=="look":program[2]=raw([left+8,y+.5,left+16,y-.5]+mid)+" c"
    res="/ProcSet[/PDF]"+("/Shading<<>>"if kind=="shading"else"")
    body="\n".join(program)+"\n"
    n=caps.stream(d,box,mat,res,body)
    patch_stream(d,n,body,kind)
    d.xref_set_key(x,'AP','<</N %d 0 R>>'%n)

def add_style(d,p,i,kind):
    fill=kind.startswith("fill")
    rs=p.search_for("Leaf "+str(i+10)+" in the spring") + p.search_for("June sample "+str(i+10))
    assert len(rs)==2
    caps.marker(d,p,fill,rs,i,"correct")
    a=next(k for k in p.annots() if k.info['content']=='tree-%02d'%i)
    x=a.xref
    root=int(d.xref_get_key(x,"AP/N")[1].split()[0])
    n=root
    def locate(n,key):return int(d.xref_get_key(n,key)[1].split()[0])
    if fill:
        n=locate(locate(root,"Resources/XObject/Mark"),"Resources/XObject/Base")
        if kind=="fill_opaque":
            d.xref_set_key(x,"CA","1")
            mid=locate(root,"Resources/XObject/Mark")
            d.xref_set_key(root,"Resources","<</XObject<</Mark %d 0 R>>/ExtGState<</S1<</BM/Multiply/AIS false>>>>>>"%mid)
            d.update_stream(root,b"/S1 gs /Mark Do\n")
        else:
            d.xref_set_key(root,"Resources/ExtGState/S0/BM","/Darken"if kind=="fill_bad"else"/Normal")
    else:
        d.xref_set_key(x,"CA",".68")
        d.xref_set_key(n,"Resources","<</ProcSet[/PDF]/ExtGState<</Gs<</BM/Normal/CA .68/ca "+(".49"if kind=="ink_bad"else".68")+"/AIS false>>>>>>")
    data=d.xref_stream(n).decode('ascii')
    lines=data.splitlines()
    if kind in ("ink_width","fill_width"):
        lines.insert(7 if fill else 4, "6.8 w")
    elif kind in ("ink_alpha","fill_normal"):
        lines.insert(7 if fill else 4,lines[1])
    if not fill:lines.insert(1,"/Gs gs")
    patch_stream(d,n,"\n".join(lines)+"\n","smooth")

styles=["fill_normal","fill_opaque","ink_alpha","fill_bad","ink_bad","ink_width","fill_width"]
def prepare():
    d=fitz.open()
    for i in range(2):
        p=d.new_page(width=606,height=585)
        p.insert_text((45,42),"Field notebook, " + ("summer stream study." if not i else "spring field survey."),fontsize=14)
        if not i:
            for j in range(9):p.insert_text((41,83+48*j),"Flow sample "+str(19+j)+"  compared in three independent measurements of the riverbed.",fontsize=10)
        else:
            for j in range(len(styles)):
                p.insert_text((45,85+70*j),"Leaf "+str(j+10)+" in the spring field guide.",fontsize=11)
                p.insert_text((45,112+70*j),"June sample "+str(j+10)+" retained as support.",fontsize=11)
    out=fitz.open()
    out.new_page(width=606,height=585).insert_text((45,55),"Notes")
    out.insert_pdf(d,from_page=1,to_page=0)
    out.save(base/"new.pdf")
    p=d[0]
    for i,kind in enumerate(good+bad):add_ink(d,p,i,kind)
    p=d[1]
    for i,kind in enumerate(styles):add_style(d,p,i,kind)
    d.save(base/"old.pdf")
    d.close();out.close()

def verify():
    def read(doc,skip):
        keys={}
        for p in doc:
            for a in p.annots():
                name=a.info['content']
                if name in skip:continue
                assert name not in keys
                root=int(doc.xref_get_key(a.xref,"AP/N")[1].split()[0])
                def draw(z):
                    pix=a.get_pixmap(matrix=fitz.Matrix(z,z),alpha=True)
                    assert any(pix.samples[3::4]),(name,z)
                    return pix.x,pix.y,pix.width,pix.height,pix.samples
                keys[name]=(p.number,a.type[1],a.vertices,a.info['title'],[draw(z)for z in (2,3)],doc.xref_get_key(root,"Matrix")[0])
        return keys
    expected={"pen-"+k for k in good}|{"tree-%02d"%i for i in range(len(styles))}
    with fitz.open(base/'out.pdf')as doc:
        actual=read(doc,set())
        print("missing",expected-set(actual),"surplus",set(actual)-expected)
        assert set(actual)==expected
    with fitz.open(base/'old.pdf')as doc:old=read(doc,{"pen-"+k for k in bad})
    assert set(old)==expected
    for name,(page,t,v,author,pixels,m)in old.items():
        q,k,u,by,image,style=actual[name]
        assert 2-page==q and t==k and v==u and by==author,name
        if name.startswith('tree')and int(name[-2:])>=3:
            assert style=='null',name
        else:assert pixels==image and style=='array',name
    print(len(good),'strokes and 3 selection styles pixel-identical at two scales.',len(bad),'invalid pen paths withheld, 4 unsafe appearances redrawn.')
if __name__=='__main__':
    if len(sys.argv)>1:verify()
    else:prepare()
