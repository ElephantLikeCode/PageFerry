"""Double-read the selected text, also verifying the note and unchanged paper."""
from pathlib import Path
import hashlib
import json
import re
import sys
from verify_proof import fitz, pd, Glyphs, annotation_rectangles

def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()

def check(pdf, source, wanted):
    note = "数字要抄到附表里。"
    with fitz.open(pdf) as result, fitz.open(source) as original:
        assert len(result) == len(original) == 3
        assert [p.get_text() for p in result] == [p.get_text() for p in original]
        assert not any(list(p.annots()) for p in original)
        assert [len(list(p.annots())) for p in result] == [0, 0, 1]
        page = result[2]
        mark, = list(page.annots())
        assert mark.type[1] == "Highlight" and mark.info["title"] == "校对组 <H>"
        assert mark.info["content"] == note
        assert len(mark.vertices) == 4
        rect = fitz.Quad(mark.vertices).rect
        letters = [c for b in page.get_text("rawdict", flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]
                   for line in b["lines"] for span in line["spans"] for c in span["chars"]]
        selected = "".join(c["c"] for c in letters if fitz.Rect(c["bbox"]).tl / 2 + fitz.Rect(c["bbox"]).br / 2 in rect)
        assert selected.strip() == wanted, (pdf, selected, wanted)
    with pd.PdfDocument(pdf.read_bytes()) as result:
        page = result[2]
        try:
            glyphs = Glyphs(page)
            [(body, boxes)] = list(annotation_rectangles(page))
            assert body == note
            selected = glyphs.covered(boxes)[1]
            assert "".join(selected.split()) == "".join(wanted.lower().split()), (pdf, selected, wanted)
        finally:
            page.close()

def verify(label):
    assert __debug__ and re.fullmatch("[A-Za-z0-9-]{1,52}", label)
    root = Path(__file__).resolve().parents[1]
    d = root / "qa" / label
    data = json.loads((d / "run.json").read_bytes())
    assert sha(root / "dist" / (data["html"] + ".html")) == data["reader"]
    rows = data["result"]
    keys = set()
    for row in rows:
        name = row["id"]
        assert re.fullmatch("[0-9]+-(side|value|all)", name) and name not in keys
        keys.add(name)
        if name == "10-value":
            assert "pdf" not in row and row["ink"] == []
            continue
        pdf, source = d / (name + ".pdf"), d / (name + "-clean.pdf")
        assert sha(pdf) == row["pdf"] and sha(source) == row["target"]
        assert row["ink"][1] == row["wanted"]
        check(pdf, source, row["wanted"])
    assert keys == {f"{n}-{t}" for n in range(16) for t in ("all","side")} | {f"{n}-value" for n in (0,3,4,10,13)}
    print("37 numeric PDF cases, 36 verified pages and one unmatched selection.")

if __name__ == "__main__":
    verify(sys.argv[1])
