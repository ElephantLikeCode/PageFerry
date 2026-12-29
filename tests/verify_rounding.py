"""Independent check on content streams, boxes, and existing notes."""
import fitz
from pathlib import Path
root=Path('qa/rounding')
def notes(page):
    return [(v.type[1],v.info.get('content'),v.info.get('title'))for v in page.annots()]
with fitz.open(root/'new.pdf')as target,fitz.open(root/'result.pdf')as out:
    assert len(target)==len(out)==2
    for i in [0,1]:
        p,q=target[i],out[i]
        assert p.read_contents()==q.read_contents()
        assert p.get_text()==q.get_text()
        assert p.cropbox==q.cropbox and p.rect==q.rect
        assert p.get_pixmap(annots=False).samples==q.get_pixmap(annots=False).samples
        assert notes(q)==notes(p)+([('Text','Check averages','Reader')]if i else[])
    print('Shared arrays detached. Contents, page boxes, text and background preserved.')
