"""Tiny one-page fixtures for quantized embedded figure text.
Regenerate locally with ReportLab's bundled Vera fonts. No files are distributed.
"""
from pathlib import Path
import fitz,reportlab,sys
from pencil import place,stream,draw,resources
from PIL import Image, ImageChops
root=Path("qa/pen-proof")
def build(mode):
    book=fitz.open()
    pg=draw(book,0,'digit' if mode=='digit' else '')
    marked=mode=='old'
    fontpath=Path(reportlab.__file__).resolve().parent/"fonts"/("VeraBd.ttf"if mode=='font'else"Vera.ttf")
    assert fontpath.is_file()
    # Keep the figure font in its own resource dictionary. A null font
    # slot on the page is a missing reference, not a valid positive.
    tmp=book.new_page()
    ref=tmp.insert_font(fontname="FigTest",fontfile=str(fontpath))
    book.delete_page(1)
    pg=book[0]
    cid=int(book.xref_get_key(ref,"DescendantFonts")[1].strip("[] ").split()[0])
    assert book.xref_get_key(cid,"Subtype")[1]=='/CIDFontType2'
    fd=int(book.xref_get_key(cid,'FontDescriptor')[1].split()[0])
    assert book.xref_get_key(fd,'FontFile2')[0]=='xref'
    # Synthetic advances: 1125, 1214 and 1442 font units on a 2048-unit grid.
    def number(x):return format(x*1000/2048,'.6g'if marked else'.8g')
    x,y,z=map(number,[1125,1214,1442])
    if mode=='width':x='549.34'
    if mode=='unit':x=number(1126)
    if mode=='not-grid':x='549.31617'
    if mode=='range':y='110'
    book.xref_set_key(cid,'W','[36 ['+x+' '+z+'] 38 '+('41'if mode=='code'else'40')+' '+y+']')
    book.xref_set_key(fd,'CapHeight','1000'if mode=='metrics'else number(1479))
    book.xref_set_key(fd,'FontBBox','[-100 -200 1250 '+number(1907)+']')
    pic=bytes([18,51,162,242,109,55] if mode!='image'else[222,20,16,242,109,55])
    it=stream(book,pic,'<</Type/XObject/Subtype/Image/BitsPerComponent 8/ColorSpace/DeviceRGB/Width 2/Height 1>>')
    glyphs='00240025002600270028' if mode!='glyph'else '00240025002700270028'
    command='q 16 0 0 8 5 22 cm /Spot Do Q BT /My 14 Tf 0.1 0.2 0.35 rg 26 20 Td <'+glyphs+'> Tj ET'
    width='120.24'if marked else '120.23999'if mode!='crop'else'94.7'
    left='0.01'if mode=='origin'else'0'
    figure=stream(book,command.encode('ascii'),f'<</Type/XObject/Subtype/Form/FormType 1/BBox[{left} 0 {width} 66]/Resources<</Font<</My {ref} 0 R>>/XObject<</Spot {it} 0 R>>>>>>')
    r=resources(book,pg)
    book.xref_set_key(r,'XObject',f'<</Figure {figure} 0 R>>')
    cmd=b'q 1 0 0 1 130 42 cm /Figure Do Q'
    if mode=='move':cmd=cmd.replace(b'130',b'131')
    last=stream(book,cmd)
    book.xref_set_key(pg.xref,'Contents','['+' '.join(f'{x} 0 R'for x in pg.get_contents()+[last])+']')
    if marked:place(book,pg,0,'')
    (root/(mode+'.pdf')).write_bytes(book.tobytes(garbage=1,deflate=True,no_new_id=True))
    book.close()
def check():
    with fitz.open(root/'old.pdf')as a,fitz.open(root/'new.pdf')as b,fitz.open(root/'restored.pdf')as c:
        assert len(c)==1 and not c.is_repaired
        p=c[0]
        marks=list(p.annots())
        assert len(marks)==1 and marks[0].type[1]=='Stamp'
        removed=fitz.open(root/'restored.pdf')
        rp=removed[0];rp.delete_annot(next(rp.annots()))
        bare=fitz.open(stream=removed.tobytes(garbage=1),filetype='pdf')
        assert not list(bare[0].annots())
        assert bare[0].read_contents()==b[0].read_contents()
        hidden=[]
        for z in (2,3):
            def paint(q,show=True):
                px=q.get_pixmap(matrix=fitz.Matrix(z,z),annots=show)
                return Image.frombytes('RGB',(px.width,px.height),px.samples)
            # A hidden stamp can still enable transparency in MuPDF.
            # Measure that difference separately. Physically remove it
            # and reopen the document to test exact background identity.
            hi=ImageChops.difference(paint(b[0]),paint(p,False))
            hidden.append(max(r[1]for r in hi.getextrema()))
            assert paint(b[0]).tobytes()==paint(bare[0]).tobytes()
            from pencil import mask,score
            orig=mask(paint(a[0]),paint(b[0]))
            after=mask(paint(p),paint(b[0]))
            assert min(score(orig,after),score(after,orig))>.98
        removed.close();bare.close()
        print('Hidden stamp, peak channel deltas',hidden)
        print('Restored figure verified at 144 and 216 dpi, underlying pages identical after removal')
if __name__=='__main__':
    root.mkdir(exist_ok=True,parents=True)
    if '--check'in sys.argv:check()
    else:
        for what in 'old new digit width unit not-grid range code origin crop metrics image font move glyph'.split():build(what)
        print('Built a nested figure with a selectable font, raster image and removable outline')
