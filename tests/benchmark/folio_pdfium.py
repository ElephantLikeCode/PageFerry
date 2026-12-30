"""Second PDF readback for known single-page highlights.

Use PDFium's own annotation API. Compare the character indices enclosed by
the actual quads with the same engine's reading of the independent reference
rectangles. Also compare the text under those rectangles across engines.
The intended input is the bounded, hash-checked revision experiment only.
"""
from collections import defaultdict
import ctypes
import re
import unicodedata

import pypdfium2 as pdfium

api = pdfium.raw


def normalized(text):
    # The raw reader retains hyphens. Only a control code explicitly marked
    # as a hyphen by PDFium is reconstituted by the caller.
    return "".join(unicodedata.normalize("NFKC", text).split())


def content_id(annot):
    n = api.FPDFAnnot_GetStringValue(annot, b"Contents", None, 0)
    assert 2 <= n <= 512 and n % 2 == 0
    data = (ctypes.c_ushort * (n//2))()
    assert api.FPDFAnnot_GetStringValue(annot, b"Contents", data, n) == n
    note = bytes(data).decode("utf-16le")
    assert note[-1] == "\0" and re.fullmatch("case-[0-9]{4}", note[:-1])
    return note[:-1]


def annotation_rectangles(page):
    for i in range(api.FPDFPage_GetAnnotCount(page)):
        annot = api.FPDFPage_GetAnnot(page, i)
        assert annot
        try:
            # The only annotations in the cleaned source and exported
            # study are the numbered highlights and their optional popups.
            kind = api.FPDFAnnot_GetSubtype(annot)
            if kind == api.FPDF_ANNOT_POPUP:
                continue
            assert kind == api.FPDF_ANNOT_HIGHLIGHT
            count = api.FPDFAnnot_CountAttachmentPoints(annot)
            assert 1 <= count <= 64
            rects = []
            for j in range(count):
                quad = api.FS_QUADPOINTSF()
                assert api.FPDFAnnot_GetAttachmentPoints(annot, j, ctypes.byref(quad))
                xs = (quad.x1, quad.x2, quad.x3, quad.x4)
                ys = (quad.y1, quad.y2, quad.y3, quad.y4)
                rects.append((min(xs), min(ys), max(xs), max(ys)))
            yield content_id(annot), rects
        finally:
            api.FPDFPage_CloseAnnot(annot)


class Glyphs:
    def __init__(self, page):
        assert not page.get_rotation()
        text = page.get_textpage()
        self.cells = []
        try:
            for i in range(text.count_chars()):
                code = api.FPDFText_GetUnicode(text, i)
                char = chr(code)
                if char.isspace():
                    continue
                # Preserve unrecognized values instead of discarding them.
                special = code == 2 and api.FPDFText_IsHyphen(text, i) == 1
                if special:
                    char = "-"
                l, b, r, t = text.get_charbox(i, loose=True)
                self.cells.append((i, (l+r)/2, (b+t)/2, char, special))
        finally:
            text.close()

    def covered(self, rects):
        positions = []
        letters = []
        breaks = 0
        for index, x, y, c, special in self.cells:
            # Independent reading order. PDFium's origin is at bottom left.
            for x1, y1, x2, y2 in rects:
                if x1 <= x < x2 and y1 < y <= y2:
                    positions.append(index)
                    letters.append(c)
                    breaks += special
                    break
        return positions, normalized("".join(letters)), breaks


def readback(grade, doc, pdf, truth, side):
    assert side in ("before", "after")
    group = defaultdict(list)
    for key, case in truth.items():
        group[case["source" if side == "before" else "page"]].append(key)
    references = {}
    placements = {}
    with pdfium.PdfDocument(pdf) as file:
        assert len(file) == len(doc)
        for i in range(len(file)):
            page = file[i]
            try:
                if i not in group and api.FPDFPage_GetAnnotCount(page) == 0:
                    continue
                grid = Glyphs(page)
                if i in group:
                    target = doc[i]
                    assert not target.rotation
                    mapping = ~target.transformation_matrix
                    lines = grade.lines(target)
                    for key in group[i]:
                        slots = truth[key][side]
                        expected = normalized(grade.at(lines, slots))
                        boxes = [list(r * mapping) for r in grade.boxes(lines, slots)]
                        indices, reading, breaks = grid.covered(boxes)
                        references[key] = (i, indices, expected == reading and bool(indices), breaks)
                for key, boxes in annotation_rectangles(page):
                    assert key in truth and key not in placements
                    ids, _, _ = grid.covered(boxes)
                    placements[key] = (i, ids)
            finally:
                page.close()
    assert references.keys() == truth.keys()
    status = []
    rendered = []
    for key in sorted(truth):
        p, points, agrees, breaks = references[key]
        rendered.append("!" if not agrees else "h" if breaks else "=")
        actual = placements.get(key)
        status.append("." if actual is None else "=" if points and (p, points) == actual else "!")
    return "".join(status), "".join(rendered)
