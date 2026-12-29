"""Editable typewriters, polygonal caps and integer bands.
The forms are generated from original, nonsensitive text. Check the real
download in another reader both before and after editing the text.
"""
from pathlib import Path
import fitz,sys,math
root=Path("qa/reader_styles")
root.mkdir(exist_ok=True,parents=True)
def dec(v):return ("%.6f"%v).rstrip("0").rstrip(".") if v else "0"
def fmt(args):return " ".join(map(dec,args))
def object_at(d,s,data=None):
    i=d.get_new_xref()
    d.update_object(i,"<<"+s+">>")
    if data!=None:d.update_stream(i,data.encode("ascii"))
    return i
def attach(d,a,n):d.xref_set_key(a.xref,"AP","<</N %s 0 R>>"%n)
id="1 0 0 1 0 0"
def frame(d,box,res,ops,meta="",matrix=True):
    move="/Matrix["+id+"]"if matrix else""
    return object_at(d,"/Type/XObject/Subtype/Form/BBox["+fmt(box)+"]"+move+"/Resources<<"+res+">>"+meta,ops)
def paper():
    d=fitz.open()
    for n,v in enumerate(["cold storage","covered trays","soil samples","northern fence"]):
        p=d.new_page(width=500,height=660)
        p.insert_text((32,52),"Records from the research garden",fontsize=18)
        p.insert_text((32,84),"Checking "+v+" before opening the gate for the day.")
        for j,w in enumerate("walnut alder beech hawthorn cedar birch pine".split()):
            p.insert_text((32,128+j*75),f"Record {v} for the {w} group.")
            p.insert_text((32,145+j*75),f"Revisit the {w} specimens on the next walk.")
    return d
def clean(d,name):
    dst=fitz.open()
    dst.new_page(width=510,height=470).insert_text((40,64),"Travel copy")
    for j in [3,0,2,1]:dst.insert_pdf(d,from_page=j,to_page=j)
    dst.save(root/(name+"-clean.pdf"),deflate=True)
    dst.close()
failures=["message","size","text","rich","font","font2","shadow","link","matrix","range","missing",
          "hidden","line","render","shift","white","empty","colour","unicode","intent","hold","component"]
def write_note(d,p,i,mode):
    y=113+75*(i%7)
    x=293
    text="Water now ("+str(i)+")" if mode!="white"else"Water n ow ("+str(i)+")"
    if mode=="unicode":text+="\u2605"
    second="Recheck at noon"
    value=text+"\n"+second
    a=p.add_freetext_annot(fitz.Rect(x,y,x+172,y+40),value)
    a.set_info(title="Assistant gardener")
    a.update()
    box=[x,660-y-40,x+172,660-y]
    ref=a.xref
    d.xref_set_key(ref,"IT","/FreeTextTypewriter"if mode!="intent"else"/FreeTextCallout")
    d.xref_set_key(ref,"C","[0.8 0 0.1]")
    d.xref_set_key(ref,"CA","1")
    if mode!="hold":d.xref_set_key(ref,"F","4")
    else:d.xref_set_key(ref,"F","6")
    for field in ["DA","BS","Rotate","CL","RD","Border","BE","RC","DS"]:
        d.xref_set_key(ref,field,"null")
    if mode=="link":d.xref_set_key(ref,"A","<</S/GoTo/D(null)>>")
    if mode=="rich":d.xref_set_key(ref,"RC","(Not visible)")
    # Omit /DA entirely, distinct from a key set to null.
    import re
    body=d.xref_object(ref)
    body=re.sub(r"  /[a-zA-Z]+ null\n","",body)
    d.update_object(ref,body)
    if mode=="empty":d.xref_set_key(ref,"DA","()")
    d.xref_set_key(ref,"Contents",fitz.get_pdf_str(value))
    font="/Helvetica"if mode!="font"else"/Times-Italic"
    col="0.8 0 0.1"if mode!="colour"else".84 0 0.1"
    res="/Font<</Sample<< /Type/Font/Subtype/Type1/BaseFont"+font+"/Encoding/MacRomanEncoding>>"
    if mode=="font2":res+="/Extra<</Type/Font/Subtype/Type1/BaseFont/Times-Roman>>"
    res+=">>"
    if mode=="component":res+="/ExtGState<</Alpha<</CA 1>>>>"
    label=("Water now ("+str(i)+")").replace("(","\\(").replace(")","\\)")
    if mode=="message":label=label.replace("now","not")
    if i%2 or mode=="text":label="("+label+")"
    else:label="<"+("Water now ("+str(i)+")").encode("ascii").hex()+">"
    if mode=="text":label="(unbalanced"
    size=0 if mode=="size"else 11
    cmd=id+" cm q BT /DeviceRGB CS "+col+" SCN /DeviceRGB cs "+col+" scn /Sample "+str(size)+" Tf "
    if mode=="hidden":cmd+="3 Tr "
    if mode=="shadow":cmd+="/Other 12 Tf "
    if mode=="render":cmd+="0 0 80 80 re f "
    x+=300 if mode=="range"else 2
    ys=[box[3]-14,box[3]-29]
    if mode=="line":ys[1]=ys[0]
    for start,part in zip(ys,[label,"("+second+")"]):
        cmd+=f"1 0 0 1 {x} {start} Tm "+part+"Tj "
    cmd+="ET Q"
    if mode=="shift":box[0]+=1
    n=frame(d,box,res,cmd,matrix=mode=="matrix")
    attach(d,a,n)
    if mode=="missing":d.xref_set_key(ref,"AP","null")
def text_cases():
    with paper()as d:
        clean(d,"note")
        for i in range(28):
            write_note(d,d[i//7],i,"ok"if i%7==0 or i>25 else failures[i-i//7-1])
        d.save(root/"note-old.pdf",deflate=True,garbage=3)
def mark(d,p,rs,i,m):
    kind=i%3
    a=p.add_underline_annot(rs)if kind==2 else p.add_highlight_annot(rs)
    vals=[.28,.2,.625]if kind==2 else [.91,.625,.12]
    a.set_info(title="Tree survey",content=f"line {i}")
    a.set_colors(stroke=vals)
    a.update()
    q=[];ops=[];g=fmt(vals)
    for rect in rs:
        x,y,u,v=rect.x0,660-rect.y0,rect.x1,660-rect.y1
        q+=[x,y,u,y,x,v,u,v]
        if not kind:
            r=(y-v)*.1
            l=x-r/3;e=u+r/3;z=.552284749831*r
            ops.append(fmt([l,y-r])+" m")
            for line,curve in [
              ([l,v+r],[l,v+r-z,l+r-z,v,l+r,v]),
              ([e-r,v],[e-r+z,v,e,v+r-z,e,v+r]),
              ([e,y-r],[e,y-r+z,e-r+z,y,e-r,y]),
              ([l+r,y],[l+r-z,y,l,y-r+z,l,y-r])]:
                if m=="point":curve[-1]+=1
                ops+=[fmt(line)+" l"]*2+[fmt(curve)+" c"]
            ops.append("h")
        elif kind==1:
            lo=math.floor(x)+(2 if m=="point"else 0);bot=math.floor(v)
            ops.append(id+" cm "+fmt([lo,bot,math.ceil(u)-lo,math.ceil(y)-bot])+" re f")
        else:
            ops.append(id+" cm "+fmt([x,v])+" m "+fmt([u,v+(2 if m=="point"else 0)])+" l S")
    bounds=[min(q[::2]),min(q[1::2]),max(q[::2]),max(q[1::2])]
    if kind:bounds=[bounds[0]-1.4,bounds[1]-1.3,bounds[2]+1.4,bounds[3]+1.3]
    d.xref_set_key(a.xref,"QuadPoints","["+fmt(q)+"]")
    d.xref_set_key(a.xref,"Rect","["+fmt(bounds)+"]")
    box=bounds.copy()
    if m=="box":box[1]-=.1
    d.xref_set_key(a.xref,"CA","1"if kind else".5")
    blend="/BM/"+("Darken"if m=="blend"else"Multiply")
    if m=="tint":g="1 0 0"
    if m=="overlay":ops.append("0 0 72 90 re f")
    if not kind:
        res="/ExtGState<</Cap<<"+blend+" /CA .5/ca .5>>>>"
        target=frame(d,box,res,"/Cap gs "+g+" rg "+" ".join(ops)+" f",matrix=False)
    else:
        cm=id+" cm "
        begin=cm+"q "
        gray="/DeviceGray CS 0 SCN /DeviceGray cs 0 scn q "+cm+"/N Do Q Q"
        rg=begin+"/DeviceRGB CS "+(g if kind==2 else"0 0 0")+" SCN /DeviceRGB cs "+(g if kind==1 else"0 0 0")+" scn "
        current=frame(d,box,"",rg+" ".join(ops)+" Q")
        current=frame(d,box,f"/XObject<</N {current} 0 R>>",begin+gray,"/Group<</S/Transparency>>")
        res="/ExtGState<</GS0<<"+blend+f">>>> /XObject<</N {current} 0 R>>"
        target=frame(d,box,res,begin+"/GS0 gs "+gray,"/HasOpacity true")
    attach(d,a,target)
def markup_cases():
    words="walnut alder beech hawthorn cedar birch pine".split()
    with paper()as d:
        clean(d,"marks")
        for i in range(28):
            p=d[i//7];rects=p.search_for(words[i%7])
            assert len(rects)==2
            mark(d,p,rects[:1+i%2],i,"ok"if i<13 else["box","point","blend","tint","overlay"][(i-13)//3])
        d.save(root/"marks-old.pdf",deflate=True,garbage=3)
def check(k):
    def read(f):
        items={}
        for p in f:
            for a in p.annots():
                key=a.info['content']
                h=f.xref_get_key(a.xref,'AP/N')
                if h[0]!='xref':continue
                xx=int(h[1].split()[0])
                synthetic=f.xref_get_key(xx,'Matrix')[0]=='array'
                values=[]
                if k=="marks"and int(key[5:])>=13:
                    values=None
                elif k=="marks"or any(key.startswith("Water now ("+str(i)+")")for i in [0,7,14,21,26,27]):
                    for s in (2,3):
                        pic=a.get_pixmap(matrix=fitz.Matrix(s,s),alpha=True)
                        values.append((pic.x,pic.y,pic.width,pic.height,pic.samples))
                items[key]=(a.type[1],p.number,a.info["title"],values,synthetic)
        return items
    with fitz.open(root/(k+"-old.pdf"))as src,fitz.open(root/(k+"-clean.pdf"))as target,fitz.open(root/(k+"-out.pdf"))as dst:
        before=read(src)
        after=read(dst)
        assert len(after)==(28 if k=="marks"else 6),(k,len(after),sorted(after))
        # A transparency group can change MuPDF's channel rounding even
        # with annotation drawing disabled. Require identical content,
        # exact text and geometry, a bound on the raw display difference,
        # AND bit-exact pages after removing /Annots in a throwaway copy.
        with fitz.open(stream=dst.tobytes(),filetype="pdf")as tmp:
            for x,y in zip(target,tmp):
                assert x.read_contents()==y.read_contents()
                assert x.rect==y.rect and x.rotation==y.rotation
                a=x.get_pixmap(annots=False).samples;b=y.get_pixmap(annots=False).samples
                assert len(a)==len(b)and max(abs(i-j)for i,j in zip(a,b))<=2
                tmp.xref_set_key(y.xref,"Annots","null")
            with fitz.open(stream=tmp.tobytes(),filetype="pdf")as bare:
                # FreeText is included by get_text() until the layer is removed.
                assert [p.get_text()for p in target]==[p.get_text()for p in bare]
                assert [p.get_pixmap().digest for p in target]==[p.get_pixmap().digest for p in bare]
        for key,(typ,i,author,px,styled)in after.items():
            name,n,who,source,_=before[key]
            assert name==typ and who==author and i==[2,4,3,1][n]
            if k=="marks":assert styled==(int(key[5:])<13),(key,styled)
            else:assert px
            assert px==source,key
        if k=="note":
            tests=0
            for page in dst:
                for a in page.annots():
                    assert dst.xref_get_key(a.xref,"DA")[1].startswith("/Helv 11 Tf")
                    a.set_info(content="A new label")
                    a.update()
                    tests+=1
            with fitz.open(stream=dst.tobytes(),filetype="pdf")as edited:
                assert tests==sum(a.info['content']=="A new label"for p in edited for a in p.annots())==6
            print("Six text boxes kept, appearance pixel-identical before edit, 22 unsuitable ones held")
        else:print("13 markers pixel-identical, 15 altered appearance programs replaced with basic style")
if __name__=="__main__":
    if len(sys.argv)==1:text_cases();markup_cases()
    else:check("note");check("marks")
