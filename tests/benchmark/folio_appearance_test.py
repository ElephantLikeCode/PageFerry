"""Small, generated PDF controls for both post hoc raster measurements.

Run from the repository root with the same PDF dependencies as --verify.
The offline recount has no third-party Python dependency.
"""
import sys

import folio_appearance as ink
import folio_backlight as background
from folio_termresults import ROOT


def check():
    import fitz
    import grade
    import pypdfium2 as pdfium
    assert fitz.VersionBind == "1.26.5" and str(pdfium.PDFIUM_INFO) == "156.0.8076.0"
    with fitz.open() as doc:
        page = doc.new_page(width=612, height=792)
        # The two runs are far enough apart to keep their cells distinct.
        page.insert_text((90, 85), "Ink", fontname="cour", fontsize=16)
        page.insert_text((121, 85), "28", fontname="cour", fontsize=14)
        page.insert_text((90, 112), "Else", fontname="cour", fontsize=16)
        cells = grade.lines(page)
        assert len(cells[0][1]) >= 3
        points = [(0, i) for i in range(3)]
        grid = ink.grid_for(cells)
        bounds = fitz.Rect(*cells[0][1][0][1]) | fitz.Rect(*cells[0][1][2][1])
        current = background.neighbours(grid, points)
        for variant in ("right", "over", "short", "away"):
            rect = fitz.Rect(bounds)
            if variant == "over":
                rect.x1 = 141
            elif variant == "short":
                rect.x1 = cells[0][1][0][1][2]
            elif variant == "away":
                rect = fitz.Rect(76, 96, 142, 116)
            mark = page.add_highlight_annot(rect)
            mark.set_info(content="case-0001")
            mark.update()
            data = doc.tobytes()
            with fitz.open(stream=data, filetype="pdf") as export, pdfium.PdfDocument(data) as viewer:
                image = viewer[0]
                try:
                    proof = export[0]
                    annotation = proof.first_annot
                    clean = proof.get_displaylist(annots=False)
                    for size in ink.SCALES:
                        i = ink.measure(clean, grid, points, annotation, size, True)
                        c = background.count(proof, current, size, background.mupdf_mask)
                        d = background.count(image, current, size)
                        assert all(isinstance(x, list) for x in (i, c, d)), (variant, i, c, d)
                        if variant == "right":
                            assert i[0] == i[1] and not i[2] and not i[5]
                            assert all(q[0] and not q[5] for q in (c, d))
                        if variant == "short":
                            assert i[3] >= 1 and i[0] < i[1]
                            assert all(0 < q[0] < q[1] and q[3] for q in (c, d))
                        if variant == "over":
                            assert i[5] > 0 and c[5] > 0 and d[5] > 0
                        if variant == "away":
                            assert not i[0] and i[6] and not c[0] and not d[0]
                finally:
                    image.close()
            assert not background.conflict(page, current[0][current[3]], "case-0001")
            page.delete_annot(mark)
        competing = page.add_highlight_annot(bounds)
        competing.set_info(content="case-0002")
        competing.update()
        assert background.conflict(page, current[0][current[3]], "case-0001")
        render = page.get_displaylist(annots=False)
        wrong_type = page.add_underline_annot(bounds)
        assert ink.measure(render, grid, points, wrong_type, 3, True) == "unsupported"
        assert ink.measure(render, grid, [], competing, 3, True) == "unsupported"
    print("Exact, clipped, extended, other line, collision and non-highlight controls passed.")


if __name__ == "__main__":
    assert __debug__
    sys.path.insert(0, str(ROOT / "tests"))
    check()
