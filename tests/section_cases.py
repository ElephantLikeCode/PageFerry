"""An independent geometry and byline check for the Chinese two-section exercise."""
import sys,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from river_review import draw,EXAMPLES,MARKS
from verify_site import mupdf,pdfium,norm
import fitz
def prepare(target):
    target.mkdir(exist_ok=True,parents=True)
    for f in ['different','renumber','repeat','mismatch','fake','example']:
        data=draw(True,f)
        dest=target/(f+'.pdf')
        if not dest.exists():dest.open('xb').write(data)
        assert data==dest.read_bytes()
def verify(target):
    assert __debug__
    a=(EXAMPLES/'river-old.pdf').read_bytes()
    b=(EXAMPLES/'river-new.pdf').read_bytes()
    assert a==draw(False)and b==draw(True)
    expected=sorted((0,by,note,norm(term))for term,(by,note)in MARKS.items())
    assert mupdf(a)[1]==pdfium(a)==expected
    changes=(target/'retained-number.pdf').read_bytes()
    source=(target/'different.pdf').read_bytes()
    txt,rest=mupdf(changes)
    assert txt==mupdf(source)[0] and rest==pdfium(changes)
    assert rest==sorted(t for t in expected if t[-1] in list(MARKS)[2:]),rest
    for width in (320,1180,390):
        data=(target/(str(width)+'-reviews.pdf')).read_bytes()
        txt,found=mupdf(data)
        assert txt==mupdf(b)[0]and found==pdfium(data)==expected
        with fitz.open(stream=data,filetype='pdf')as out,fitz.open(stream=b,filetype='pdf')as original:
            assert len(out)==len(original)==2
            assert all(pg.read_contents()==original[pg.number].read_contents() for pg in out)
    print("Three Chinese review downloads in two engines. Four notes in each copy, two bylines.")
if __name__=='__main__':
    if not __debug__:raise ValueError("Use standard Python assertions")
    {'prepare':prepare,'verify':verify}[sys.argv[1]](Path(sys.argv[2]))
