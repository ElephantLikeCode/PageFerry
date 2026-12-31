"""Cross-check the origin of a PDF selection in the publisher's JATS.

Neither the PDF's section labels nor the matcher's candidate scores are
used. The audit deliberately returns sets: a quoted review can genuinely
occur twice. A hit does not assign a target or judge the note's meaning.
"""
from dataclasses import dataclass
from itertools import product
import unicodedata
from xml.etree import ElementTree


# Different roles in the publisher's files. Q is narrower than a reply.
SUBARTICLES = {"referee-report": "R", "author-comment": "A", "editor-report": "E"}
MAIN = {"front": "F", "body": "B", "back": "D"}
WIDTH = 36
LIGATURES = str.maketrans(dict(zip("ﬀﬁﬂﬃﬄﬅﬆ", ("ff", "fi", "fl", "ffi", "ffl", "st", "st"), strict=True)))


def flat(text):
    # Keep signs, digits, case, punctuation and visible hyphens.
    text = unicodedata.normalize("NFC", text.translate(LIGATURES))
    return "".join(text.split()).replace("\u00ad", "")


@dataclass(frozen=True)
class Segment:
    kind: str
    text: str
    quoted: tuple


def segment(root, kind):
    pieces = []
    labels = []

    def add(text, quoted):
        if text:
            s = flat(text)
            pieces.append(s)
            labels.extend([quoted] * len(s))

    def visit(node, quoted=False):
        inside = quoted or node.tag == "disp-quote"
        add(node.text, inside)
        for child in node:
            visit(child, inside)
            add(child.tail, inside)
    visit(root)
    return Segment(kind, "".join(pieces), tuple(labels))


def unpack(payload, article, version):
    assert len(payload) <= 400_000 and b"<!ENTITY" not in payload
    root = ElementTree.fromstring(payload)
    assert root.tag == "article"
    keys = {node.text for node in root.findall("./front/article-meta/article-id")}
    assert f"10.7554/eLife.{article}.{version}" in keys
    parts = []
    for node in root:
        if node.tag == "sub-article":
            kind = SUBARTICLES[node.get("article-type")]
        else:
            kind = MAIN[node.tag]
        parts.append(segment(node, kind))
    return parts


def hits(sections, windows):
    """Every matching role, including quotations embedded in a reply."""
    kinds = set()
    for left, middle, right in windows:
        query = left + middle + right
        for section in sections:
            index = section.text.find(query)
            while index >= 0:
                start = index + len(left)
                stop = start + len(middle)
                quoted = section.quoted[start:stop]
                if section.kind == "A" and any(quoted):
                    kinds.add("Q" if all(quoted) else "X")
                else:
                    kinds.add(section.kind)
                index = section.text.find(query, index + 1)
    return "".join(sorted(kinds)) or "?"


def windows(lines, points, width=WIDTH):
    """Exact visible text with both flanks, within a single page.

    A physical line end may keep or lose a printed hyphen between letters.
    Enumerate all forms (at most four ambiguous breaks). A visible hyphen
    inside a line cannot be removed. Never include another page or bridge
    a hole in the selected characters.
    """
    assert 12 <= width <= 96
    if not points:
        return []
    start, stop = tuple(points[0]), tuple(points[-1])
    if start > stop:
        return []
    chars = []
    indices = []
    for line, (direction, glyphs) in enumerate(lines):
        for glyph, (ch, box) in enumerate(glyphs):
            indices.append((line, glyph))
            chars.append(ch)
    i = indices.index(start)
    j = indices.index(stop) + 1
    if len(points) != j - i or any(tuple(a) != b for a, b in zip(points, indices[i:j], strict=True)):
        return []
    # Four extra glyphs per side leave room for the optional line ends.
    lo, hi = max(0, i - width - 4), min(len(chars), j + width + 4)
    cuts = [k for k in range(max(1, lo), min(hi, len(chars) - 1))
            if chars[k] in ("-", "‐") and indices[k][0] + 1 == indices[k+1][0]
            and chars[k-1].isalpha() and chars[k+1].isalpha()]
    if len(cuts) > 4:
        return []
    result = set()
    for bits in product((False, True), repeat=len(cuts)):
        skip = {k for k, omit in zip(cuts, bits, strict=True) if omit}

        def read_span(first, last):
            return flat("".join(chars[k] for k in range(first, last) if k not in skip))

        left = read_span(lo, i)[-width:]
        middle = read_span(i, j)
        right = read_span(j, hi)[:width]
        if middle and len(left) == width == len(right):
            result.add((left, middle, right))
    return sorted(result)


def classify(sections, layout, position):
    if position is None:
        return "."
    page, selection = position
    return hits(sections, windows(layout[page], selection))
