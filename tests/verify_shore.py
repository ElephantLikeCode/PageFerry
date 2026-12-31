"""Read each two-line selection back from the actual exported copy."""
from pathlib import Path
import ctypes
import sys

import fitz
import pypdfium2 as pdfium

from verify_titles import compact, rect, seen

api = pdfium.raw
QUOTE = compact("A second copy of the map was kept in the weatherproof field-survey kit by the west door of the coast station.")
NOTE = "野外记录用了两种纸，雨天采用哪一种？"


def mupdf(path):
    found = []
    with fitz.open(path) as doc:
        assert len(doc) == 5
        text = [p.get_text() for p in doc]
        for p in doc:
            for a in p.annots():
                assert p.number == 3 and a.type[1] == "Highlight"
                assert len(a.vertices) == 8 and a.info["content"] == NOTE
                cells = [((g["bbox"][0]+g["bbox"][2])/2, (g["bbox"][1]+g["bbox"][3])/2, g["c"])
                         for block in p.get_text("rawdict", flags=0)["blocks"]
                         for row in block.get("lines", []) for span in row["spans"] for g in span["chars"]]
                found.append([seen(cells, rect([v for xy in a.vertices[n:n+4] for v in xy])) for n in (0, 4)])
    return text, found


def second_engine(path):
    found = []
    with pdfium.PdfDocument(path) as doc:
        assert len(doc) == 5
        for i in range(len(doc)):
            p = doc[i]
            try:
                if not api.FPDFPage_GetAnnotCount(p):
                    continue
                table = p.get_textpage()
                glyphs = []
                for k in range(table.count_chars()):
                    code = api.FPDFText_GetUnicode(table, k)
                    # PDFium can expose its internal line-end placeholder.
                    # Accept it only when its own hyphen flag is set.
                    if code == 2:
                        assert api.FPDFText_IsHyphen(table, k) == 1
                        code = ord("-")
                    s = chr(code)
                    l, t, r, b = table.get_charbox(k, loose=True)
                    glyphs.append(((l+r)*.5, (t+b)*.5, s))
                table.close()
                for j in range(api.FPDFPage_GetAnnotCount(p)):
                    a = api.FPDFPage_GetAnnot(p, j)
                    assert a
                    try:
                        kind = api.FPDFAnnot_GetSubtype(a)
                        if kind == api.FPDF_ANNOT_POPUP:
                            continue
                        assert i == 3 and kind == api.FPDF_ANNOT_HIGHLIGHT
                        assert api.FPDFAnnot_CountAttachmentPoints(a) == 2
                        size = api.FPDFAnnot_GetStringValue(a, b"Contents", None, 0)
                        assert 2 <= size <= 1024 and size % 2 == 0
                        raw = (ctypes.c_ushort * (size // 2))()
                        assert api.FPDFAnnot_GetStringValue(a, b"Contents", raw, size) == size
                        assert bytes(raw).decode("utf-16-le") == NOTE + chr(0)
                        hit = []
                        for n in (0, 1):
                            q = api.FS_QUADPOINTSF()
                            assert api.FPDFAnnot_GetAttachmentPoints(a, n, ctypes.byref(q))
                            hit.append(seen(glyphs, rect([q.x1,q.y1,q.x2,q.y2,q.x3,q.y3,q.x4,q.y4])))
                        found.append(hit)
                    finally:
                        api.FPDFPage_CloseAnnot(a)
            finally:
                p.close()
    return found


def verify(directory):
    assert __debug__
    text, empty = mupdf(directory / "same.pdf")
    assert not empty and not second_engine(directory / "same.pdf")
    old = directory / "old.pdf"
    _, marks = mupdf(old)
    assert len(marks) == 1 and marks == second_engine(old)
    assert marks[0][0].endswith("field-") and "".join(marks[0]) == QUOTE
    exports = sorted(directory.glob("*-copy.pdf"))
    assert len(exports) == 10
    for path in exports:
        revised, marks = mupdf(path)
        assert revised == text and len(marks) == 1
        assert marks == second_engine(path)
        assert marks[0][1].startswith("field-survey") and "".join(marks[0]) == QUOTE
    print("10 exports, verified page text, note, printed hyphen and all selected characters with both engines.")


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
