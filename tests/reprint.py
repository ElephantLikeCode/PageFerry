"""Re-render a scan with the installed PyMuPDF. Inspect the resulting
PDF again with an independent reader. All charts are fictional.
"""
from pathlib import Path
import sys,fitz,math
import tide
base=Path('qa/reprint')
def save(doc,k):
    (base/(k+'.pdf')).write_bytes(doc.tobytes(garbage=3,no_new_id=True,deflate=True))
def print_to(doc,old,j,dpi,tag):
    p=old[j]
    pm=p.get_pixmap(annots=False,dpi=dpi,alpha=False,colorspace=fitz.csRGB)
    if tag in ('spot','mark','extra','edge','line'):
        raw=bytearray(pm.samples)
        x,y={'spot':(29,120),'mark':(156,438),'extra':(346,385),'edge':(496,662),'line':(142,475)}[tag]
        off=(int(y*dpi/72)*pm.width+int(x*dpi/72))*3
        assert 0<=off<len(raw)
        raw[off]^=1
        pm=fitz.Pixmap(fitz.csRGB,pm.width,pm.height,bytes(raw),0)
    q=doc.new_page(width=p.rect.width,height=p.rect.height)
    ref=q.insert_image(q.rect,pixmap=pm,keep_proportion=False)
    if tag=='stamp':q.draw_rect((200,330,260,341),color=(1,0,0))
    if tag=='crop':q.set_cropbox(fitz.Rect(.13,.1,497.99,663.99))
    if tag=='rotate':q.set_rotation(180)
    if tag=='shift':
        c=q.get_contents()[0]
        original=doc.xref_stream(c)
        delta=original.replace(b" 0 0 cm",b" 0.002 0 cm")
        assert delta!=original
        doc.update_stream(c,delta)
def create():
    tide.build()
    base.mkdir(parents=True,exist_ok=True)
    with fitz.open(tide.base/'book.pdf')as book:
        for dpi in [78,93,103,122,136]:
            with fitz.open()as out:
                if dpi==103:out.new_page().insert_text((78,84),'Fieldwork')
                for j in [2,0,1]:print_to(out,book,j,dpi,'clean')
                save(out,'pool'+str(dpi))
        with fitz.open()as before:
            before.insert_pdf(book,from_page=0,to_page=0)
            save(before,'single')
        for k in ('spot','mark','extra','edge','line','stamp','crop','rotate','shift','twice','reverse','copies','tiny','edit-twin'):
            with fitz.open()as out:
                if k=='reverse':out.insert_pdf(book,from_page=0,to_page=0,annots=False)
                print_to(out,book,0,55 if k=='tiny'else 97,k)
                if k=='twice':out.insert_pdf(book,from_page=0,to_page=0,annots=False)
                if k=='copies':print_to(out,book,0,105,'clean')
                if k=='edit-twin':print_to(out,book,0,105,'spot')
                save(out,k)
def check():
    total=0
    with fitz.open(tide.base/'book.pdf')as old:
        for n in [78,93,103,122,136]:
            with fitz.open(base/('pool%d.pdf'%n))as target,fitz.open(base/('pool%d-out.pdf'%n))as out:
                assert len(out)==len(target)==3+int(n==103)
                order=([-1]if n==103 else [])+[2,0,1]
                for p,j in enumerate(order):
                    want=tide.forms(old[j])if j>=0 else {}
                    got=tide.forms(out[p])
                    assert want==got,(n,p,len(got))
                    total+=len(want)
                    assert out[p].get_pixmap(annots=False).samples==target[p].get_pixmap(annots=False).samples
    print('Verified',total,'individual marks, including original pen paths, markup, titles and notes')
    assert total==60
if __name__=='__main__':check()if '--check'in sys.argv else create()
