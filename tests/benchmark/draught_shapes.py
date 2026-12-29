"""Public exercise sheets. All figures to be moved are synthetic."""
from draught_source import *
import math,gc
def encode(doc):
    return doc.tobytes(garbage=3,deflate=True,no_new_id=True)
def job_shapes(doc,p,idx):
    w,h=p.rect.width,p.rect.height
    for j in range(12):
        u,v=((.19+.301*(j%3))*w,(.16+.21*(j//3))*h)
        k=j%6
        x0=u-34;y0=v-16
        x1=u+34;y1=v+16
        box=(x0,y0,x1,y1)
        if k==0:a=p.add_rect_annot(box)
        elif k==1:a=p.add_circle_annot(box)
        elif k in [2,3]:
            a=p.add_line_annot((x0,y1),(x1,y0))
            if k==3:a.set_line_ends(fitz.PDF_ANNOT_LE_NONE,fitz.PDF_ANNOT_LE_OPEN_ARROW)
        elif k==4:a=p.add_polygon_annot([(x0,v),(u-4,y0),(x1,v-6),(x1-8,y1),(x0+15,y1)])
        else:a=p.add_polyline_annot([(x0,y0),(x0+19,y1),(x1-16,y0),(x1,y1)])
        a.set_colors(stroke=([.1,.22,.76],[.85,.14,.12],[.14,.47,.21])[(idx+j)%3])
        a.set_border(width=[1.,1.5,2.][(j+idx)%3])
        a.set_info(title='Unit '+str((idx+j)%5+1),content=('Review %d.%02d'%(idx,j)) if (j+idx+(j//6))%2 else '')
        a.update()
        doc.xref_set_key(a.xref,'NM',fitz.get_pdf_str('plot-%03d-%02d'%(idx,j)))
        doc.xref_set_key(a.xref,'M',fitz.get_pdf_str("D:20260405040000Z"))
        if j>=6:doc.xref_set_key(a.xref,'AP','null')
def pilot():
    home=base/'pilot'
    with fitz.open()as src:
        for i in range(2):
            p=src.new_page(width=600,height=800)
            p.insert_text((60,70),"Calibration geometry and pilot observations, series "+str(21+i))
            job_shapes(src,p,i)
        fix(home/'old.pdf',encode(src))
        with fitz.open()as dst:
            dst.insert_pdf(src,from_page=1,to_page=0,annots=False)
            fix(home/'new.pdf',encode(dst))
    print('pilot ready')
if __name__=='__main__':pilot()
