"""Round-trip probes for clipped, nested drawings. Original synthetic material."""
import fitz,sys,re
from pathlib import Path
from PIL import Image,ImageChops,ImageFilter
from paper_ink import draw,resources,stream,W,H
root=Path("qa/pencil")
def write(path,doc):
    (root/(path+".pdf")).write_bytes(doc.tobytes(no_new_id=True,deflate=True,garbage=1))
    doc.close()
def place(d,p,n,issue):
    # A separate captured stroke layer, not an annotation object.
    layer=b'q Q q /Cs1 cs .93 .50 .03 sc /Gs1 gs /Gs2 gs '
    value=["06:12","27","16:45"][n]
    # Search just this page's observation to avoid the footer.
    area=[z for z in p.search_for(value)if 330<z.y0<360][0]
    x,y=area.x0-33,H-area.y1-170
    width=area.width+13
    ink=f"{x} {y+3} m {x+width} {y+2} l {x+width-1} {y+19} l {x+1} {y+18} l f "
    second=f"/Cs2 cs .17 sc /Gs3 gs /Gs4 gs {x-9} {y-1} m {x+width+4} {y-1} l {x+width} {y+1} l {x-9} {y+1.5} l f "
    suffix=ink+second
    if issue=='shape':suffix="0 0 m 2 5 l f "
    if issue=='opaque':suffix='0 0 m 400 0 l 400 300 l 0 300 l f '
    if issue=='white':suffix='1 1 1 sc '+ink
    if issue=='scale':suffix=ink+"2 0 0 1 0 0 cm "
    if issue=='verb':suffix=ink+"(secret) Tj "
    if issue=='extra':suffix=ink+"q Q "
    if issue=='hidden':suffix=ink+"0 0 m 10 10 l 38 10 l 3 -0.0001 l f "
    if issue=='channel':suffix='0 sc '+ink
    if issue=='path':suffix=ink+'1 3 m 3 5 l 4 2 l '
    if issue=='gray':suffix=ink+second.replace('.17 sc','.28 .34 .25 sc')
    suffix=re.sub(r'-?\d+\.\d{9,}',lambda m:format(float(m[0]),'.6f'),suffix)
    layer=layer+suffix.encode()+b'Q'
    if issue=='empty':layer=b'q Q'
    params=' <</Type/ExtGState/ca .5>>'
    if issue=='effect':params=' <</Type/ExtGState/ca .5/SMask/None>>'
    res='<</ProcSet[/PDF]/ColorSpace <</Cs1/DeviceRGB/Cs2/DeviceGray>>/ExtGState <</Gs1 <</BM/Multiply>>/Gs2'+params+'/Gs3 <</ca 1>>/Gs4 <</BM/Normal>>>>>>'
    shape='/Type/XObject/Subtype/Form/FormType 1/Name/FRM'
    sign=''if issue=='no-mark'else'/PSPDF:V 2'if issue=='wrong-mark'else'/PSPDF:V 1'
    inner=stream(d,layer,'<<'+shape+sign+'/BBox[0 0 430 300]/Resources'+res+'>>')
    tx='0.3'if issue=='shear'else'0'
    command=f'q 1 {tx} 0 1 25 170 cm /F83 Do Q'.encode()
    if issue=='multi':command+=b' /F83 Do'
    frame=f'{W} {H+1}'if issue=='crop'else f'{W} {H}'
    outer=stream(d,command,'<<'+shape+f'/BBox[0 0 {frame}]/Resources<</XObject<</F83 {inner} 0 R>>>>>>')
    d.xref_set_key(resources(d,p),'XObject/FFT2',str(outer)+' 0 R')
    pre=stream(d,b'q ')
    use=stream(d,b'Q q 1 0 0 1 0 0 cm /FFT2 Do Q')
    ids=p.get_contents()
    if issue=='middle':ids.append(stream(d,b'1 0 0 rg 55 319 7 12 re f'))
    d.xref_set_key(p.xref,'Contents','['+' '.join(str(i)+' 0 R'for i in [pre,*ids,use])+']')
def make(name,order,issue='',marked=False):
    book=fitz.open()
    for n in order:
        page=draw(book,n,issue)
        if n==-1:continue
        page.insert_text((340,510),"2029"if issue=="distant"else"2028",fontsize=11)
        # Keep content and text identical when only a body resource changes.
        dots=b'0.8 g 0 0 15 6 re f'if issue!='reference'else b'0.1 g 0 0 15 6 re f'
        dot=stream(book,dots,'<</Type/XObject/Subtype/Form/FormType 1/BBox[0 0 15 6]/Resources<<>>>>')
        book.xref_set_key(resources(book,page),'XObject',f'<</Tag {dot} 0 R>>')
        use=stream(book,b'q 1 0 0 1 286 526 cm /Tag Do Q')
        ids=page.get_contents()+[use]
        book.xref_set_key(page.xref,'Contents','['+' '.join(f'{n} 0 R'for n in ids)+']')
        if marked:place(book,page,n,issue)
    if marked:book.set_metadata({'author':'origin-only-private','title':'not exported'})
    write(name,book)
def prepare():
    root.mkdir(exist_ok=True,parents=True)
    for label,order in [('paper',[0,1,2]),('reverse',[-1,2,1,0]),('twice',[2,1,1,0]),('lost',[1,2]),('other',[0])]:
        make(label,order)
    make('mark',[0,1,2],marked=True)
    for label in ['digit','distant','point','jump','water','existing','reference','turn']:
        make(label,[0,1,2],label)
    for mode in 'shape opaque white scale verb extra hidden channel path gray empty effect no-mark wrong-mark shear multi crop middle'.split():
        make('bad-'+mode,[0],mode,True)
    print('Prepared nested-form controls')
def render(p,k,active):
    px=p.get_pixmap(matrix=fitz.Matrix(k,k),annots=active,colorspace=fitz.csRGB)
    return Image.frombytes('RGB',(px.width,px.height),px.samples)
def mask(a,b):
    x,y,z=ImageChops.difference(a,b).split()
    return ImageChops.lighter(ImageChops.lighter(x,y),z).point(lambda v:255 if v>=12 else 0)
def score(a,b):
    n=a.histogram()[255]
    assert n>=90
    return ImageChops.multiply(a,b.filter(ImageFilter.MaxFilter(3))).histogram()[255]/n
def check():
    values=[];total=0;marks=0;hidden=[]
    for label,pairs in [('paper',[(0,0),(1,1),(2,2)]),('reverse',[(2,1),(1,2),(0,3)]),('lost',[(1,0),(2,1)]),
                        ('twice',[(2,0),(0,3)]),('only',[(2,1)])]:
        target=label if label!='only'else'reverse'
        with fitz.open(root/'mark.pdf')as a,fitz.open(root/(target+'.pdf'))as b,fitz.open(root/('result-'+label+'.pdf'))as c:
            assert len(c)==len(b)and c.metadata==b.metadata
            assert all('PSPDF:V'not in c.xref_object(n)for n in range(1,c.xref_length()))
            owners={i:j for j,i in pairs}
            for i,page in enumerate(c):
                assert page.get_text()==b[i].get_text()
                assert page.read_contents()==b[i].read_contents()
                assert page.rect==b[i].rect and page.rotation==b[i].rotation
                annot=list(page.annots())
                assert len(annot)==int(i in owners)
                if annot:
                    assert annot[0].type[0]==fitz.PDF_ANNOT_STAMP
                    marks+=1
                for k in [2,3]:
                    base=render(b[i],k,False)
                    # A hidden Stamp can leave the page composited through a
                    # transparency group. Report that RGB difference as well.
                    # With the Stamp removed, require *exact* original pixels.
                    diff=ImageChops.difference(render(page,k,False),base)
                    peak=max(hi for _,hi in diff.getextrema())
                    if not annot:assert peak==0
                    hidden.append(peak)
                    if annot:
                        old=mask(render(a[owners[i]],k,False),base)
                        overlay=mask(render(page,k,True),base)
                        values.extend([score(old,overlay),score(overlay,old)])
                if annot:page.delete_annot(annot[0])
                total+=1
            with fitz.open(stream=c.tobytes(),filetype='pdf')as cleared:
                for q in cleared:
                    assert not list(q.annots()) and q.read_contents()==b[q.number].read_contents()
                    for size in (2,3):
                        assert render(q,size,True).tobytes()==render(b[q.number],size,True).tobytes()
    print("When merely hidden:",sum(v>0 for v in hidden),"of",len(hidden),"renders vary. Peak RGB change",max(hidden),"of 255.")
    print("After deletion and reopen, zero changed pixels at both sizes.")
    assert min(values)>=.98
    print('Opened 5 PDFs.',marks,'removable drawings.',total,'pages. Worst coverage',round(min(values),6))
if __name__=='__main__':
    if '--check'in sys.argv:check()
    else:prepare()
