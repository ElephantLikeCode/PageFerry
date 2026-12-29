"""Independent readback for native page marks, plus deliberately hostile
or ambiguous surfaces. No borrowed files; all cases are generated here."""
import math
from pathlib import Path
from collections import Counter
import sys
import fitz
folder=Path('qa/sheets')
folder.mkdir(parents=True,exist_ok=True)
def base(blank=False,title='Mooring 15'):
    d=fitz.open()
    p=d.new_page(width=455,height=614)
    if not blank:
        p.insert_text((30,88),title,fontsize=20)
        for i in range(9):
            p.insert_text((30,138+i*45),'A constant text layer is insufficient for reading the chart.')
            p.draw_rect((38,150+i*45,219+i*19,157+i*45),color=None,fill=(.65,.20,.14))
    return d
def addpen(d,p=0):
    a=d[p]
    pen=a.add_ink_annot([[(50,155),(77,150),(152,147)],[(149,142),(157,147),(149,155)]])
    pen.set_colors(stroke=(.11,.32,.57))
    pen.set_border(width=2.5)
    pen.set_info(title='Survey',content='Check the count',subject='Site')
    pen.update()
    return pen.xref
def generate():
    for tag in ['same','pixels','hidden','crop','rotated','stamp','present','sparse','echo','copies','active','image','thread','graph','tone','blank','number','shape','nested','opaque']:
        blank=tag in ('sparse','blank')
        with base(blank)as a,base(blank,title='Mooring 51'if tag=='number'else 'Mooring 15')as b:
            if tag=='sparse':
                for d in (a,b):d[0].draw_line((15,15),(16,16))
            if tag=='echo':a.insert_pdf(base())
            if tag=='copies':b.insert_pdf(base())
            if tag=='shape':
                p=a[0]
                for m in (p.add_line_annot((100,91),(360,119)),p.add_rect_annot((111,145,275,183)),p.add_circle_annot((100,186,300,206)),p.add_polygon_annot([(187,203),(177,293),(245,248)]),p.add_polyline_annot([(190,355),(203,266),(216,270)])):
                    m.set_colors(stroke=(.7,.1,.11));m.set_border(width=2);m.set_info(content=m.type[1]);m.update()
            else:
                num=addpen(a)
                if tag=='pixels':b[0].draw_rect((308,331,309,332),fill=(.02,.02,.02),color=None)
                if tag=='graph':b[0].draw_rect((219,149,355,158),fill=(.65,.20,.14))
                if tag=='tone':b[0].draw_circle((125,234),50,color=(1,0,0))
                if tag=='hidden':a.xref_set_key(num,'F','2')
                if tag=='present':addpen(b)
                if tag=='stamp':b[0].add_stamp_annot((40,432,265,472))
                if tag=='rotated':b[0].set_rotation(90)
                if tag=='crop':b[0].set_cropbox(fitz.Rect(0,0,430,610))
                if tag=='active':a.xref_set_key(num,'A','<</S/URI/URI(about:blank)>>')
                if tag=='image':
                    obj=int(a.xref_get_key(num,'AP/N')[1].split()[0])
                    a.update_stream(obj,b'q BT (not a path) Tj ET Q')
                if tag=='thread':
                    p=a[0]
                    z=p.add_text_annot((32,80),'A reply belongs to the original, too.')
                    z.set_irt_xref(num);z.update()
                if tag in ('nested','opaque'):
                    obj=int(a.xref_get_key(num,'AP/N')[1].split()[0])
                    other=a.get_new_xref()
                    a.update_object(other,a.xref_object(obj))
                    a.update_stream(other,a.xref_stream(obj))
                    a.xref_set_key(obj,'Resources',f'<</XObject<</Sheet {other} 0 R>>>>')
                    a.update_stream(obj,b'q /Sheet Do Q')
                    if tag=='opaque':a.xref_set_key(other,'Subtype','/Unknown')
            dest=folder/tag
            dest.mkdir(exist_ok=True)
            for doc,name in [(a,'old'),(b,'new')]:
                (dest/(name+'.pdf')).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
def entry(a):
    def flatten(x):
        if isinstance(x,(list,tuple)):
            return tuple(flatten(t)for t in x)
        return round(x,3)
    kind=a.type[1]
    verts=a.vertices if kind not in ('Square','Circle')else list(a.rect)
    return kind,flatten(verts),a.info['title'],a.info['content'],a.info['subject']
def check():
    with fitz.open('examples/ink-old.pdf')as a,fitz.open('examples/ink-new.pdf')as b,fitz.open(folder/'moved.pdf')as c:
        assert [p.get_text()for p in b]==[p.get_text()for p in c]
        expected=Counter(([2,1,3][p.number],entry(t))for p in a for t in p.annots())
        got=Counter((p.number,entry(t))for p in c for t in p.annots())
        assert expected==got,(expected-got,got-expected)
        assert len(got)==12
        for i,j in [(0,2),(2,3)]:
            assert a[i].get_pixmap().samples==c[j].get_pixmap().samples
        assert b[4].get_pixmap().samples==c[4].get_pixmap().samples
        p=c[1]
        hl=next(t for t in p.annots()if t.type[1]=='Highlight')
        assert len(hl.vertices)==8
    for tag in ('same','nested','shape'):
        d=folder/tag
        with fitz.open(d/'old.pdf')as a,fitz.open(d/'out.pdf')as b:
            assert Counter(entry(t)for t in a[0].annots())==Counter(entry(t)for t in b[0].annots())
            assert a[0].get_pixmap().samples==b[0].get_pixmap().samples
    print('Original and exported note, vertex, handwriting raster and disjoint highlight checks passed.')
if __name__=='__main__':
    if '--check'in sys.argv:check()
    else:generate()
