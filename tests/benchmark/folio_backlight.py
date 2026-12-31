"""Crop unmodified output PDFs twice, once with highlights and once without.

These complementary measurements use the *background* of glyph
cells. The isolated MuPDF measurement uses dark ink. Neither estimates
the meaning of a comment. Both are post hoc, on the same edition pairs.
"""
from collections import defaultdict
from contextlib import ExitStack
from math import ceil, floor

from folio_appearance import METHODS, SCALES, grid_for, overlap, sampling
from folio_termresults import read, sha

FIELDS = (
    "changed", "background", "measurable", "faint", "foreign_cells",
    "spill", "other_line", "maxspill",
)
CODES = ("other_mark", "no_pixels", "too_wide", "no_neighbours")
# A region is defined by the intended glyph cells alone, never by either
# program's highlight rectangle. All files in this study use US Letter.
WIDTH, HEIGHT = 612, 792
MARGIN = 6
LIMIT = 4_000_000


def neighbours(grid, points):
    fitz, np = sampling()
    cells, lookup, rows = grid
    target = np.zeros(len(cells), dtype=bool)
    target[[lookup[tuple(p)] for p in points]] = True
    active = target.copy()
    for row in np.unique(rows[target]):
        line = cells[target & (rows == row)]
        rect = fitz.Rect(*line[:, :2].min(axis=0), *line[:, 2:].max(axis=0))
        active |= overlap(cells, rect + (-MARGIN, -MARGIN, MARGIN, MARGIN))
    near = cells[active]
    return (cells, rows, target, active,
            fitz.Rect(*near[:, :2].min(axis=0), *near[:, 2:].max(axis=0)))


def rectangle(area):
    return (max(0, floor(area.x0 - 2)), max(0, floor(area.y0 - 2)),
            min(WIDTH, ceil(area.x1 + 2)), min(HEIGHT, ceil(area.y1 + 2)))


def mask(page, area, scale):
    """Compare RGB values at identical device pixels in two real renderings."""
    _, np = sampling()
    x0, y0, x1, y1 = rectangle(area)
    crop = (x0, HEIGHT - y1, WIDTH - x1, y0)
    pair = []
    for visible in (False, True):
        bitmap = page.render(scale=scale, crop=crop, draw_annots=visible)
        try:
            values = bitmap.to_numpy()
            assert values.shape[:2] == ((y1-y0)*scale, (x1-x0)*scale)
            assert values.ndim == 3 and values.shape[2] >= 3
            pair.append(values[:, :, :3].copy())
        finally:
            bitmap.close()
    return compare(*pair)


def mupdf_mask(page, area, scale):
    """Identical paper/background test on the *whole* MuPDF page."""
    fitz, np = sampling()
    x0, y0, x1, y1 = rectangle(area)
    pair = []
    for visible in (False, True):
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csRGB,
                              clip=fitz.Rect(x0, y0, x1, y1), annots=visible, alpha=False)
        assert (pix.x, pix.y) == (x0*scale, y0*scale)
        assert pix.width == (x1-x0)*scale and pix.height == (y1-y0)*scale
        assert pix.n == 3
        pair.append(np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, pix.n))
    return compare(*pair)


def compare(paper, final):
    _, np = sampling()
    window = np.min(paper, axis=2) >= 230
    # Use directional differences on uint8, avoiding unsigned wrap.
    delta = np.maximum(paper, final) - np.minimum(paper, final)
    return window, np.max(delta, axis=2) >= 32


def count(page, region, scale, sampling_mask=mask):
    _, np = sampling()
    cells, rows, target, active, area = region
    x0, y0, x1, y1 = rectangle(area)
    if (x1-x0) * (y1-y0) * scale * scale > LIMIT:
        return "too_wide"
    white, changed = sampling_mask(page, area, scale)
    h, w = white.shape
    owner = np.zeros((h, w), dtype=np.int32)
    for k in np.flatnonzero(overlap(cells, area)):
        a, b, c, d = (ceil(v*scale - .5) for v in cells[k])
        a, c = max(0, a-x0*scale), min(w, c-x0*scale)
        b, d = max(0, b-y0*scale), min(h, d-y0*scale)
        if c > a and d > b:
            box = owner[b:d, a:c]
            box[:] = np.where(box == 0, k+1, -1)
    single = white & (owner > 0)
    total = np.bincount(owner[single]-1, minlength=len(cells))
    visible = np.bincount(owner[single & changed]-1, minlength=len(cells))
    eligible = active & (total >= 12)
    neighbours = eligible & ~target
    if not (eligible & target).any():
        return "no_pixels"
    if not neighbours.any():
        return "no_neighbours"
    spill = neighbours & (4*visible >= total)
    different = ~np.isin(rows, rows[target])
    maximum = int((10000 * visible // np.maximum(1, total))[neighbours].max())
    return [int(visible[target].sum()), int(total[target].sum()), int((eligible & target).sum()),
            int((eligible & target & (2*visible < total)).sum()), int(neighbours.sum()),
            int(spill.sum()), int((spill & different).sum()), maximum]


def conflict(page, cells, key):
    import grade
    for mark in page.annots():
        if grade.annotation_key(mark.info.get("content", "")) == key:
            continue
        # Other highlights can extend a little outside their declared rect.
        if overlap(cells, mark.rect + (-4, -4, 4, 4)).any():
            return True
    return False


def inspect(pair, labels, registration, versions, *, use_mupdf=False):
    """Identical inclusion rule for both programs, default and all-first apart."""
    import grade
    import pypdfium2 as pdfium
    fitz, _ = sampling()
    assert str(pdfium.PDFIUM_INFO) == "156.0.8076.0"
    assert sha(pair / "lock.json") == registration["lock"]
    lock = read(pair / "lock.json")
    assert lock["personal"] is False and lock["group"] == "edition"
    assert lock["input_sha256"] == [sha(pair / name) for name in ("old.pdf", "new.pdf")]
    assert lock["gold"] == sha(pair / "truth.json")
    truth = read(pair / "truth.json")
    selected = {code: [None] * len(truth) for code in METHODS}
    for suffix in ("", "All"):
        readers = ("trial"+suffix, "gamma"+suffix)
        grouped = defaultdict(list)
        for j, key in enumerate(sorted(truth)):
            if all(labels[code][j] == "=" for code in readers):
                grouped[truth[key]["page"]].append((j, key))
        if not grouped:
            continue
        with ExitStack() as stack:
            paper = stack.enter_context(fitz.open(pair/"new.pdf"))
            docs = []
            for code in readers:
                program, file = METHODS[code]
                dest = pair.parent.parent / "outputs" / program / pair.name
                receipt = read(dest / "run.json")
                assert receipt["ok"] and receipt["input_sha256"] == lock["input_sha256"]
                if program != "gamma":
                    assert receipt["qa"] == versions[program]
                assert sha(dest / file) == receipt["out"][file]
                annotations = stack.enter_context(fitz.open(dest/file))
                image = stack.enter_context(pdfium.PdfDocument(dest/file))
                assert len(paper) == len(annotations) == len(image)
                docs.append((code, annotations, image))
            for number, items in sorted(grouped.items()):
                source = paper[number]
                assert not source.rotation and source.rect == fitz.Rect(0, 0, WIDTH, HEIGHT)
                grid = grid_for(grade.lines(source))
                with ExitStack() as pages:
                    copies = []
                    for code, doc, image in docs:
                        page = image[number]
                        pages.callback(page.close)
                        assert page.get_size() == (WIDTH, HEIGHT) and page.get_rotation() == 0
                        copies.append((code, doc[number], page))
                    for index, key in items:
                        region = neighbours(grid, truth[key]["after"])
                        hit = any(conflict(p, region[0][region[3]], key) for _, p, _ in copies)
                        for code, p, page in copies:
                            marks = [m for m in p.annots()
                                     if grade.annotation_key(m.info.get("content", "")) == key]
                            assert len(marks) == 1 and marks[0].type[1] == "Highlight"
                            selected[code][index] = (
                                ["other_mark"] * len(SCALES) if hit else
                                [count(p, region, resolution, mupdf_mask) if use_mupdf
                                 else count(page, region, resolution) for resolution in SCALES]
                            )
                fitz.TOOLS.store_shrink(70)
    return selected
