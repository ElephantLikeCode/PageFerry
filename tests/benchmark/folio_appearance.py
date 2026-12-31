"""Exploratory readback of visible ink under one saved annotation.

This diagnostic does not alter the registered geometry scores. It uses
the annotation's own opacity mask, not its rectangle as a substitute
for the painted area. It is a fixed benchmark, not a general PDF CLI.
"""
from math import ceil, isfinite

from folio_termresults import read, sha

SCALES = (3, 5)
FIELDS = (
    "inside", "target", "faint", "absent", "outside", "spill",
    "line", "maxspill", "noink", "peak", "stored",
)
# Unavailable is distinct from a stored mark with no visible coverage.
CODES = ("missing", "wrong_page", "oversize", "blank", "no_pixels", "unsupported")
METHODS = {"trial": ("pffoot31", "raw.pdf"),
           "trialAll": ("pffoot31", "suggested.pdf"),
           "gamma": ("gamma", "raw.pdf"),
           "gammaAll": ("gamma", "suggested.pdf")}
LIMIT = 5_000_000


def sampling():
    import numpy as np
    import fitz
    assert __debug__ and fitz.VersionBind == "1.26.5" and np.__version__ == "2.3.5"
    return fitz, np


def grid_for(lines):
    import numpy as np
    indices, rectangles = [], []
    for i, (_, cells) in enumerate(lines):
        for j, (_, rect) in enumerate(cells):
            indices.append((i, j))
            rectangles.append(rect)
    return (np.asarray(rectangles, dtype=np.float64).reshape((-1, 4)),
            {key: n for n, key in enumerate(indices)},
            np.array([i for i, _ in indices], dtype=np.int32))


def overlap(cells, bound):
    return ((cells[:, 0] < bound.x1) & (cells[:, 1] < bound.y1) &
            (cells[:, 2] > bound.x0) & (cells[:, 3] > bound.y0))


def measure(render, grid, points, annot, scale, stored):
    """Return integral dark-pixel and glyph counts at one resolution."""
    fitz, np = sampling()
    cells, lookup, rows = grid
    if not len(cells) or not points or annot.type[1] != "Highlight":
        return "unsupported"
    target = np.zeros(len(cells), dtype=bool)
    target[[lookup[tuple(p)] for p in points]] = True
    edge = annot.rect
    if not all(isfinite(v) for v in edge) or edge.is_empty or edge.is_infinite:
        return "unsupported"
    # Include complete neighbouring characters, even if only the tip of
    # a superscript intersects the highlight. Include all intended cells.
    active = cells[overlap(cells, edge + (-1, -1, 1, 1)) | target]
    area = fitz.Rect(*active[:, :2].min(axis=0), *active[:, 2:].max(axis=0))
    area |= edge
    area += (-1, -1, 1, 1)
    if (ceil(area.width * scale) + 4) * (ceil(area.height * scale) + 4) > LIMIT:
        return "oversize"
    zoom = fitz.Matrix(scale, scale)
    alpha = annot.get_pixmap(matrix=zoom, alpha=True, colorspace=fitz.csGRAY)
    if not alpha.width or not alpha.height or not alpha.alpha:
        return "blank"
    raw = np.frombuffer(alpha.samples_mv, np.uint8).reshape(alpha.height, alpha.width, alpha.n)
    opacity = raw[:, :, -1]
    peak = int(opacity.max())
    if not peak:
        return "blank"
    picture = render.get_pixmap(matrix=zoom, colorspace=fitz.csGRAY, alpha=False, clip=area)
    h, w = picture.height, picture.width
    if not h or not w or picture.n != 1 or not h * w <= LIMIT:
        return "unsupported"
    dark = np.frombuffer(picture.samples_mv, np.uint8).reshape(h, w) < 153
    dx, dy = alpha.x - picture.x, alpha.y - picture.y
    left, right = max(dx, 0), min(w, dx + alpha.width)
    top, bottom = max(dy, 0), min(h, dy + alpha.height)
    paint = np.zeros((h, w), dtype=bool)
    if right > left and bottom > top:
        both = opacity[top-dy:bottom-dy, left-dx:right-dx]
        paint[top:bottom, left:right] = both >= (peak + 1) // 2

    # Pixel centres in half-open cells. Discard ambiguous pixels in two
    # cells. Rectangles come from the annotation-free revised document.
    owner = np.zeros((h, w), dtype=np.int32)
    for k in np.flatnonzero(overlap(cells, area)):
        x0, y0, x1, y1 = (ceil(v * scale - .5) for v in cells[k])
        x0, x1 = max(x0 - picture.x, 0), min(x1 - picture.x, w)
        y0, y1 = max(y0 - picture.y, 0), min(y1 - picture.y, h)
        if x1 > x0 and y1 > y0:
            block = owner[y0:y1, x0:x1]
            block[:] = np.where(block == 0, k + 1, -1)
    valid = dark & (owner > 0)
    available = np.bincount(owner[valid] - 1, minlength=len(cells))
    painted = np.bincount(owner[valid & paint] - 1, minlength=len(cells))
    total = int(available[target].sum())
    if not total:
        return "no_pixels"
    measurable = available >= 5
    spill = ~target & measurable & (4 * painted >= available)
    other = ~np.isin(rows, rows[target])
    printed = target & measurable
    max_pct = int((10000 * painted // np.maximum(1, available))[~target & measurable].max(initial=0))
    return [int(painted[target].sum()), total,
            int((printed & (10 * painted < 9 * available)).sum()),
            int((printed & (painted == 0)).sum()), int(painted[~target].sum()),
            int(spill.sum()), int((spill & other).sum()), max_pct,
            int((target & ~measurable).sum()), peak, int(stored)]


def inspect(one, labels, locks, versions):
    """Read a single paired paper. Every PDF input must match its receipt."""
    import grade
    fitz, _ = sampling()
    assert sha(one / "lock.json") == locks["lock"]
    lock = read(one / "lock.json")
    assert lock["personal"] is False and lock["group"] == "edition"
    assert lock["input_sha256"] == [sha(one / name) for name in ("old.pdf", "new.pdf")]
    assert lock["gold"] == sha(one / "truth.json")
    truth = read(one / "truth.json")
    keys = sorted(truth)
    assert len(keys) == lock["n"] == len(labels["kind"])
    result = {}
    for method, (reader, filename) in METHODS.items():
        folder = one.parent.parent / "outputs" / reader / one.name
        receipt = read(folder / "run.json")
        assert receipt["ok"] and receipt["input_sha256"] == lock["input_sha256"]
        if reader != "gamma":
            assert receipt["qa"] == versions[reader]
        path = folder / filename
        out = {}
        if path.exists():
            assert sha(path) == receipt["out"][filename]
            with fitz.open(one / "new.pdf") as paper, fitz.open(path) as copy:
                assert len(paper) == len(copy)
                for page in copy:
                    if not page.first_annot:
                        continue
                    original = paper[page.number]
                    assert not original.rotation and not page.rotation
                    assert original.rect == page.rect
                    render = original.get_displaylist(annots=False)
                    grid = grid_for(grade.lines(original))
                    for mark in page.annots():
                        k = grade.annotation_key(mark.info.get("content", ""))
                        assert k in truth and k not in out
                        if truth[k]["page"] != page.number:
                            out[k] = ["wrong_page"] * len(SCALES)
                            continue
                        stored = copy.xref_get_key(mark.xref, "AP")[0] != "null"
                        out[k] = [measure(render, grid, truth[k]["after"], mark, level, stored)
                                  for level in SCALES]
                    del grid, render
                fitz.TOOLS.store_shrink(60)
        assert set(out) == {k for k, val in zip(keys, labels[method], strict=True) if val != "."}
        result[method] = [out.get(k, ["missing"] * len(SCALES)) for k in keys]
    return result
