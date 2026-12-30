"""Identify a strict subset of Gamma's default nonexact highlights.

Point PF_LAB at one prepared and evaluated arm. This is a secondary
description of mismatches. It never changes the exact result or truth.
No document text, local paths or reader identities are reported.
"""
from collections import Counter
import json
import re

from folio_compare import base, fitz, grade, read, sha, sources


def inspect(directory, key, seal, outputs=None):
    assert fitz.VersionBind == "1.26.5"
    assert re.fullmatch(r"f[defhijklmnopqrstuvwx]\d{2}", key)
    pair = directory/"pairs"/key
    out = (directory/"outputs" if outputs is None else outputs)/"gamma"/key
    assert sha(pair/"lock.json") == seal
    lock = read(pair/"lock.json")
    assert lock["personal"] is False and lock["group"] == "edition"
    assert sha(pair/"truth.json") == lock["gold"]
    assert [sha(pair/name) for name in ("old.pdf", "new.pdf")] == lock["input_sha256"]
    reference = read(pair/"truth.json")
    run = read(out/"run.json")
    assert run["key"] == key and run["tool"] == "gamma" and run["ok"]
    assert run["input_sha256"] == lock["input_sha256"]
    assert sha(out/"raw.pdf") == run["out"]["raw.pdf"]
    result = {}
    with fitz.open(pair/"new.pdf") as new:
        cache = {}
        found, other = grade.read_export(out/"raw.pdf", new, cache, reference)
        assert not other
        for tag, target in reference.items():
            if target["kind"] not in ("printed", "joined"):
                continue
            hits = found.get(tag, [])
            if not hits:
                continue
            assert len(hits) == 1
            page, points = hits[0][0]
            expected = target["after"]
            if page != target["page"] or not points or len(expected) != len(points) + 1:
                continue
            missing = set(map(tuple, expected)) - set(map(tuple, points))
            if len(missing) != 1:
                continue
            row, col = next(iter(missing))
            line = cache[page][row][1]
            # Subtracting just that one glyph must restore the exact
            # ordered sequence. Do not count other shifts or additions.
            if (col == len(line)-1 and line[col][0] in ("-", "‐", "\u00ad") and
                    [p for p in expected if tuple(p) != (row, col)] == points):
                result[tag] = "near" if 2*len(points)/(len(points)+len(expected)) >= .9 else "other"
    return result


if __name__ == "__main__":
    total = Counter()
    for paper, source_lock in sources():
        notes = inspect(base, paper, source_lock)
        total.update(notes.values())
        if notes:
            print(json.dumps(dict(paper=paper, ends=notes), sort_keys=True))
        fitz.TOOLS.store_shrink(100)
    print(json.dumps(dict(total=dict(total)), sort_keys=True))
