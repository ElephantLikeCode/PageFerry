"""Secondary strata from the source PDFs and gold labels alone.

No candidate output is used to decide which marks to count. A printed
hyphen observed within a line in at least one edition is a spelling clue,
not a dictionary or an assertion about what the author meant.
"""
from collections import Counter
from functools import lru_cache
import json
import re

from folio_compare import base, fitz, grade, read, sha, sources

END, RETAINED, SHIFT, INCOMING = 1, 2, 4, 8
TOKEN = re.compile(r"(?=(?<!\w)([a-zA-Z]{2,40})([-‐])(\n?)([a-zA-Z]{2,40})(?!\w))")
LINE_END = ("-", "‐", "\u00ad")


def page_map(rows):
    # Coordinates use the same non-space index convention as the gold file.
    # Keep whitespace in the matching stream so 'data set' cannot become 'dataset'.
    stream = []
    source = []
    ends = set()
    for i, row in enumerate(rows):
        if i:
            stream.append("\n")
            source.append(None)
        col = -1
        for ch in row:
            if not ch.isspace():
                col += 1
            stream.append(ch)
            source.append(None if ch.isspace() else (i, col))
        if row.rstrip().endswith(LINE_END):
            ends.add((i, col))
    text = "".join(stream)
    tokens = []
    for m in TOKEN.finditer(text):
        left, dash, gap, right = m.groups()
        word = left + dash + right
        covered = frozenset(t for t in source[m.start(1):m.end(4)] if t is not None)
        assert len(covered) == len(word)
        tokens.append((word, bool(gap), covered))
    return ends, tokens


def sheet(doc, number):
    page = doc[number]
    data = page.get_text("rawdict", flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)
    rows = ["".join(ch["c"] for span in line["spans"] for ch in span["chars"])
            for block in data["blocks"] for line in block.get("lines", [])]
    # Check that the letters indexed above have the exact coordinates used
    # by the reference reader, including blank lines, controls and ligatures.
    assert ["".join(s.split()) for s in rows] == [
        "".join(g for g, _ in line) for _, line in grade.lines(page)]
    return page_map(rows)


def selected(layout, points):
    ends, tokens = layout
    region = {tuple(x) for x in points}
    return bool(ends & region), {(word, gap) for word, gap, loc in tokens if loc <= region}


def classify(left, right):
    _, a = left
    end, b = right
    result = END if end else 0
    for word, broken in a:
        if not broken and (word, False) in b:
            result |= RETAINED
        if (word, not broken) in b:
            result |= RETAINED | SHIFT
            if not broken:
                result |= INCOMING
    return result


def inspect(pair, seal):
    assert fitz.VersionBind == "1.26.5"
    assert re.fullmatch(r"f[efhijklmnopqrstu]\d\d", pair.name)
    assert sha(pair/"lock.json") == seal
    lock = read(pair/"lock.json")
    names = [pair/"old.pdf", pair/"new.pdf"]
    assert lock["personal"] is False and lock["group"] == "edition"
    assert sha(pair/"truth.json") == lock["gold"]
    assert [sha(p) for p in names] == lock["input_sha256"]
    labels = read(pair/"truth.json")
    assert len(labels) == lock["n"]
    classified = []
    with fitz.open(names[0]) as a, fitz.open(names[1]) as b:
        @lru_cache(maxsize=12)
        def lookup(side, number):
            return sheet(b if side else a, number)
        try:
            for i, (tag, note) in enumerate(sorted(labels.items()), 1):
                assert tag == f"case-{i:04d}"
                if note["kind"] not in ("printed", "joined"):
                    continue
                left = selected(lookup(False, note["source"]), note["before"])
                right = selected(lookup(True, note["page"]), note["after"])
                mask = classify(left, right)
                if mask:
                    classified.append([i, mask])
        finally:
            lookup.cache_clear()
    return classified


if __name__ == "__main__":
    total = Counter()
    for key, seal in sources():
        found = inspect(base/"pairs"/key, seal)
        for _, bits in found:
            for flag in (END, RETAINED, SHIFT, INCOMING):
                total[flag] += bool(bits & flag)
        print(json.dumps(dict(key=key, marks=found), separators=(",", ":")))
        fitz.TOOLS.store_shrink(100)
    print(json.dumps(dict(total=dict(total))))
