"""Read the final copy with two engines. Never use displayed counts as gold."""
from pathlib import Path
import ctypes
from contextlib import closing
import hashlib
import json
import sys
import fitz
import pypdfium2 as pdfium
from verify_titles import compact, rect, seen

api = pdfium.raw
expected = {
    "only-second": ("补充索引中的馆藏编号。", "We checked the inventory against the labels on the back."),
    "only-third": ("按每张地图一支纸筒准备。", "We found 81 paper maps in the third drawer of the oak cabinet."),
}
expected["one-group"] = expected["only-second"]

def read_primary(file):
    with fitz.open(file) as doc:
        assert len(doc) == 1
        page = doc[0]
        cells = [((p["bbox"][0]+p["bbox"][2])/2, (p["bbox"][1]+p["bbox"][3])/2, p["c"])
                 for block in page.get_text("rawdict", flags=0)["blocks"]
                 for line in block.get("lines", []) for span in line["spans"] for p in span["chars"]]
        found = []
        for a in page.annots():
            assert a.type[1] == "Highlight" and len(a.vertices) == 4
            bounds = rect([v for corner in a.vertices for v in corner])
            found.append((a.info["content"],seen(cells,bounds)))
        return page.get_text(),found

def read_secondary(file):
    out = []
    with pdfium.PdfDocument(file) as doc:
        assert len(doc)==1
        with closing(doc[0]) as page:
            table = page.get_textpage()
            cells = []
            try:
                for i in range(table.count_chars()):
                    char = chr(api.FPDFText_GetUnicode(table, i))
                    x, y, r, b = table.get_charbox(i, loose=True)
                    cells.append(((x+r)*.5,(y+b)*.5,char))
            finally:
                table.close()
            for j in range(api.FPDFPage_GetAnnotCount(page)):
                ann = api.FPDFPage_GetAnnot(page,j)
                assert ann
                try:
                    kind = api.FPDFAnnot_GetSubtype(ann)
                    if kind == api.FPDF_ANNOT_POPUP:
                        continue
                    assert kind == api.FPDF_ANNOT_HIGHLIGHT
                    assert api.FPDFAnnot_CountAttachmentPoints(ann)==1
                    quad = api.FS_QUADPOINTSF()
                    assert api.FPDFAnnot_GetAttachmentPoints(ann,0,ctypes.byref(quad))
                    bounds = rect([quad.x1,quad.y1,quad.x2,quad.y2,quad.x3,quad.y3,quad.x4,quad.y4])
                    size = api.FPDFAnnot_GetStringValue(ann,b"Contents",None,0)
                    assert 2<=size<=4096 and not size%2
                    array = (ctypes.c_ushort * (size//2))()
                    assert api.FPDFAnnot_GetStringValue(ann,b"Contents",array,size)==size
                    note = bytes(array).decode("utf-16-le")
                    assert note.endswith(chr(0))
                    out.append((note[:-1],seen(cells,bounds)))
                finally:
                    api.FPDFPage_CloseAnnot(ann)
    return out

def run(d):
    assert __debug__
    pixels = json.loads((d/"checks.json").read_bytes())
    assert not pixels["errors"] and len(pixels["variants"])==12
    assert len(pixels["frames"])==42
    assert all(mode in ("excluded","extra-review") for _,mode in pixels["variants"])
    text, before = read_primary(d/"new.pdf")
    assert not before and not read_secondary(d/"new.pdf")
    verified = {}
    for w in (1360,375,320,768,414,1024):
        for tag,(note,quote) in expected.items():
            file=d/f"{w}-{tag}.pdf"
            fresh, marks = read_primary(file)
            assert fresh == text and marks == [(note,compact(quote))],file
            assert marks == read_secondary(file),file
            verified[file.name] = hashlib.sha256(file.read_bytes()).hexdigest()
    data = (json.dumps(verified, sort_keys=True, indent=2)+"\n").encode()
    path = d/"verified.json"
    if not path.exists():
        path.open("xb").write(data)
    assert path.read_bytes()==data
    print("Native highlighter positions, notes and printed page confirmed",len(verified))

if __name__=="__main__":
    run(Path(sys.argv[1]))
