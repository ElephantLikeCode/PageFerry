"""Original markup styles. Only draw primitive lines and capsules."""
import fitz,sys,math
from pathlib import Path
base=Path("qa/pen_caps")
base.mkdir(exist_ok=True,parents=True)
words="pine ash cedar birch hemlock fir juniper larch elm oak maple willow lime elder alder hazel aspen acacia poplar spruce".split()
mutations=["correct","tint","point","box","blend","shape","matrix","width","program","alpha","resource","curve"]
def dec(v):return ("%.7f"%v).rstrip("0").rstrip(".")if v else"0"
def raw(data):return " ".join(dec(x)for x in data)
def stream(doc,box,mat,res,body,group=""):
    x=doc.get_new_xref()
    doc.update_object(x,"<</Type/XObject/Subtype/Form/FormType 1/BBox["+raw(box)+"]/Matrix["+raw(mat)+"]/Resources<<"+res+">>"+group+">>")
    doc.update_stream(x,body.encode("ascii"))
    return x
def marker(doc,p,fill,rs,k,m):
    a=p.add_highlight_annot(rs)if fill else p.add_underline_annot(rs)
    x=a.xref
    ink=[.94,.6,.18]if fill else[.09,.18,.3]
    alpha=.55 if fill else 1.
    q=[]
    for r in rs:q+=[r.x0,p.rect.height-r.y0,r.x1,p.rect.height-r.y0,r.x0,p.rect.height-r.y1,r.x1,p.rect.height-r.y1]
    box=[1e5,1e5,-1e5,-1e5]
    width=(q[1]-q[5])/16
    ops=[raw(ink if m!="tint"else [.2,.2,.2])+(" rg"if fill else" RG"),dec(width+(.2 if m=="width"else 0))+" w"]
    for j in range(0,len(q),8):
        u,y,w,_,_,v,_,_=q[j:j+8]
        h=y-v
        pad=h*math.sqrt(2)/6.
        r=width/2 if fill else width
        box=[min(box[0],u-pad-r),min(box[1],v-r),max(box[2],w+pad+r),max(box[3],y+r)]
        d=.45 if m=="point"else 0.
        if fill:
            top=pad+(.4 if m=="curve"else 0.)
            ops+=[raw([u+d,v])+" m",raw([u-pad,v+pad,u-pad,y-top,u,y])+" c",
                 raw([w,y])+" l",raw([w+pad,y-pad,w+pad,v+pad,w,v])+" c","f"]
        else:
            ops+=[raw([u+d,v+h/7])+" m",raw([w,v+h/7])+" l S"]
    if m=="shape":ops.append("1 1 2 2 re f")
    if m=="program":ops.append("q Q")
    if m=="box":box[1]-=.25
    if fill:doc.xref_set_key(x,'CA',dec(alpha))
    mat=[1,0,0,1,-box[0],-box[1]+(.2 if m=="matrix"else 0)]
    res="/ProcSet[/PDF]"+("/Shading<<>>"if m=="resource"else"")
    inner=stream(doc,box,mat,res,"\n".join(ops)+"\n")
    if fill:
        frame=[0,0,box[2]-box[0],box[3]-box[1]]
        plain=[1,0,0,1,0,0]
        middle=stream(doc,frame,plain,"/XObject<</Base %s 0 R>>"%inner,"/Base Do\n","/Group<</S/Transparency>>")
        ca=.3 if m=="alpha"else alpha
        graphics="/ExtGState<</S0<</Type/ExtGState/ca %s/CA %s/AIS false>>/S1<</BM/%s>>>>"%(dec(ca),dec(ca),"Screen"if m=="blend"else"Multiply")
        root=stream(doc,frame,plain,graphics+"/XObject<</Mark %s 0 R>>"%middle,"/S0 gs /S1 gs /Mark Do\n")
    else:root=inner
    doc.xref_set_key(x,'C','['+raw(ink)+']')
    doc.xref_set_key(x,'Rect','['+raw(box)+']')
    doc.xref_set_key(x,'QuadPoints','['+raw(q)+']')
    doc.xref_set_key(x,'AP','<</N %d 0 R>>'%root)
    doc.xref_set_key(x,'Contents',fitz.get_pdf_str("tree-%02d"%k))
    doc.xref_set_key(x,'T',fitz.get_pdf_str('Harbor'))
    doc.xref_set_key(x,'F','4')
def prepare():
    d=fitz.open()
    for z in range(4):
        p=d.new_page(width=606,height=585)
        p.insert_text((45,51),"LEAF INDEX   /   SHEET %d"%(z+1),fontsize=13)
        for j in range(5):
            k=5*z+j
            label=words[k].capitalize()
            text="The "+label+" sample came from the "+words[(k+11)%20]+" grove in the summer survey."
            more="A second "+label+" specimen was stored under glass for comparison."
            p.insert_text((45,100+88*j),text,fontsize=11)
            p.insert_text((45,123+88*j),more,fontsize=11)
    new=fitz.open()
    new.new_page(width=606,height=585).insert_text((45,55),"Seasonal records")
    for k in [2,0,3,1]:new.insert_pdf(d,from_page=k,to_page=k)
    new.save(base/"new.pdf")
    new.close()
    for z in range(4):
        p=d[z]
        for j in range(5):
            k=5*z+j
            text="The "+words[k].capitalize()+" sample"
            more="A second "+words[k].capitalize()+" specimen"
            rects=p.search_for(text)
            assert len(rects)==1
            if k%3!=0:rects+=p.search_for(more)
            if k<8:marker(d,p,k%2==0,rects,k,"correct")
            else:marker(d,p,k not in [8,9,10,14,15],rects,k,mutations[1+(k-8)%11])
    d.save(base/"old.pdf",deflate=True)
    d.close()
def audit():
    def marks(doc):
        out={}
        for p in doc:
            for a in p.annots():
                key=a.info['content'];assert key not in out
                assert a.info['title']=='Harbor'
                mat=fitz.Matrix(2,2)
                pix=a.get_pixmap(matrix=mat,alpha=True)
                f=int(doc.xref_get_key(a.xref,'AP/N')[1].split()[0])
                assert any(pix.samples[3::4])
                out[key]=(a.type[1],p.number,a.vertices,(pix.x,pix.y,pix.width,pix.height,pix.samples),doc.xref_get_key(f,'Matrix')[0])
        return out
    old=fitz.open(base/'old.pdf');out=fitz.open(base/'out.pdf')
    a=marks(old);b=marks(out)
    print("transferred",len(a),len(b),sorted(a.keys()-b.keys()))
    assert len(a)==len(b)==20
    for key,(kind,p,path,pixels,_)in a.items():
        t,q,v,data,stamp=b[key]
        assert t==kind and q==[2,4,1,3][p]
        assert len(path)==len(v)and all(max(abs(i-j)for i,j in zip(x,y))<.0005 for x,y in zip(path,v))
        num=int(key[-2:])
        if num<8:
            assert stamp=='array'and pixels==data,(key,stamp)
        else:assert stamp=='null',(key,stamp)
    print('All 8 valid appearances are pixel-identical. All 12 altered templates use the normal redrawn style.')
if __name__=="__main__":
    if len(sys.argv)>1:audit()
    else:prepare()
