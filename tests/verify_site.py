"""Independently read the downloaded copies. Run from the source root.
Usage: python tests/verify_site.py qa/site dist/index.html
"""
import base64
import ctypes
import hashlib
import json
import re
import sys
from pathlib import Path

import fitz
import pypdfium2 as pd
from pypdfium2 import raw as api


def little_string(annot, key):
    size = api.FPDFAnnot_GetStringValue(annot, key, None, 0)
    assert size % 2 == 0 and 2 <= size <= 131072
    buffer = (ctypes.c_ushort * (size // 2))()
    assert api.FPDFAnnot_GetStringValue(annot, key, buffer, size) == size
    return bytes(buffer).decode("utf-16le").removesuffix("\x00")


def norm(text):
    return re.sub(r"\s+", "", text)


def covered(chars, boxes):
    return norm("".join(c for c, x, y in chars if any(l <= x <= r and t <= y <= b for l, t, r, b in boxes)))


def mupdf(pdf):
    marks = []
    with fitz.open(stream=pdf, filetype="pdf") as doc:
        text = [(p.get_text(), p.rotation, tuple(p.rect)) for p in doc]
        for p in doc:
            flags = fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES
            raw = p.get_text("rawdict", flags=flags)
            chars = []
            for block in raw["blocks"]:
                for line in block.get("lines", []):
                    for span in line["spans"]:
                        for char in span["chars"]:
                            x, y, u, v = char["bbox"]
                            chars.append((char["c"], (x+u)/2, (y+v)/2))
            for item in p.annots():
                assert item.type[1] == "Highlight"
                verts = item.vertices
                boxes = []
                for i in range(0, len(verts), 4):
                    xs, ys = zip(*verts[i:i+4])
                    boxes.append((min(xs), min(ys), max(xs), max(ys)))
                marks.append((p.number, item.info["title"], item.info["content"], covered(chars, boxes)))
    return text, sorted(marks)


def pdfium(pdf):
    marks = []
    with pd.PdfDocument(pdf) as doc:
        for n in range(len(doc)):
            page = doc[n]
            text = page.get_textpage()
            try:
                chars = []
                for i in range(text.count_chars()):
                    c = chr(api.FPDFText_GetUnicode(text, i))
                    if c.isspace():
                        continue
                    x, y, u, v = text.get_charbox(i, loose=True)
                    chars.append((c, (x+u)/2, (y+v)/2))
                for i in range(api.FPDFPage_GetAnnotCount(page)):
                    a = api.FPDFPage_GetAnnot(page, i)
                    try:
                        if api.FPDFAnnot_GetSubtype(a) == api.FPDF_ANNOT_POPUP:
                            continue
                        assert api.FPDFAnnot_GetSubtype(a) == api.FPDF_ANNOT_HIGHLIGHT
                        boxes = []
                        for j in range(api.FPDFAnnot_CountAttachmentPoints(a)):
                            quad = api.FS_QUADPOINTSF()
                            assert api.FPDFAnnot_GetAttachmentPoints(a, j, ctypes.byref(quad))
                            xs, ys = [quad.x1,quad.x2,quad.x3,quad.x4], [quad.y1,quad.y2,quad.y3,quad.y4]
                            boxes.append((min(xs), min(ys), max(xs), max(ys)))
                        marks.append((n, little_string(a, b"T"), little_string(a, b"Contents"), covered(chars, boxes)))
                    finally:
                        api.FPDFPage_CloseAnnot(a)
            finally:
                text.close()
                page.close()
    return sorted(marks)


def verify(directory, html):
    log = json.loads((directory/"runs.json").read_bytes())
    assert not log["errors"] and log["cases"]
    study = re.search(r'const \[first,last\]=(\["JVBER[^;]+\])\.map\(', html.read_text(encoding='utf8'))
    demo = base64.b64decode(json.loads(study.group(1))[1])
    if "served" in log:
        assert hashlib.sha256(html.read_bytes()).hexdigest() == log["served"]
    files = count = 0
    for case in log["cases"]:
        assert case["ok"]
        for saved in case["files"] + case["downloads"]:
            assert hashlib.sha256((directory/saved["file"]).read_bytes()).hexdigest() == saved["sha"]
        label = case["label"]
        for saved in case["downloads"]:
            if not saved["file"].endswith(".pdf"):
                continue
            path = directory/saved["file"]
            originals = [entry["file"] for entry in case["files"] if entry["file"].endswith("-new.pdf")]
            assert len(originals) == int(bool(case["files"]))
            reference = (directory/originals[0]).read_bytes() if originals else demo
            body, marks = mupdf(path.read_bytes())
            original, before = mupdf(reference)
            assert original == body, path
            assert all(m in marks for m in before)
            second = pdfium(path.read_bytes())
            assert second == marks, (path, second[:2], marks[:2])
            assert len(marks) == saved["expected"]
            if label.startswith("reader-"):
                phrase = "availablebeforenoon" if path.stem.endswith("-short") else "notavailablebeforenoon"
                assert marks == sorted([(2,"校对组 <H>","核对单位后保留 14.8 km。 <正文> & 备注","thecoast"),
                                        (2,"校对组 <H>","到场前再确认。",phrase)])
            elif label in ("leaf", "study", "margin"):
                assert marks == [(2, "澜", "这句话能支持原来的结论吗？", "notsignificantafteradjustment")]
            elif label in ("automatic", "batch"):
                assert marks == sorted([(i//12+1, "研究员 <J>", "Log "+str(1000+i),
                                        "level"+str(1000+i)+"inbasin"+chr(65+i%26)) for i in range(132)])
            elif label in ("wide", "turn", "duplicate", "mixed", "retained", "empty"):
                fresh = [m for m in marks if m[1] != "New"]
                assert fresh and all(t[3] == "level1000inbasinA" for t in fresh)
                if label == "empty":
                    assert fresh[0][2] == ""
                if label == "wide":
                    assert fresh[0][2].endswith("\nEnd")
            else:
                raise AssertionError("Unknown output "+saved["file"])
            count += len(marks)
            files += 1
            print("Verified", path.name, len(marks))
    print("OK", len(log["cases"]), "flows,", files, "PDFs,", count, "highlights in both engines")


if __name__ == "__main__":
    verify(Path(sys.argv[1]), Path(sys.argv[2]))
