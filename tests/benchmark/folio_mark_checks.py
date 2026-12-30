"""Repeat all registered constructed controls for four PDF text mark types.

Use PF_LAB for an empty scratch directory. Supply the seven test roots
with their original pairs subdirectories. No test document is published.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess

from folio_styles import (base, read, sha, pin, fitz, here, root, grade,
                          LINE_QA, TYPES, rotated, attributes, expected)

SOURCE = "4d1c07d82f5b3c1fe53539d1b7506f4d0bcbf8e592aaa1bf9f3a36f3a7f37739"


def originals(paths):
    pairs = {}
    for directory in paths:
        for p in (directory / "pairs").iterdir():
            if not p.is_dir() or not re.fullmatch("p[cdelxyz][0-9]{3}", p.name):
                continue
            assert p.name not in pairs
            pairs[p.name] = p
    seals = {k:sha(v / "lock.json") for k, v in pairs.items()}
    data = json.dumps(seals, sort_keys=True, separators=(",", ":")).encode()
    assert len(pairs) == 166 and hashlib.sha256(data).hexdigest() == SOURCE
    return pairs


def stage(pairs):
    payload = {}
    for name, src in sorted(pairs.items()):
        meta = read(src / "lock.json")
        assert not meta["personal"] and meta["n"] == 1 and meta["group"] == "check"
        assert sha(src / "truth.json") == meta["gold"]
        assert [sha(src / k) for k in ("old.pdf", "new.pdf")] == meta["input_sha256"]
        truth = read(src / "truth.json")
        assert list(truth) == ["case-0001"]
        d = base / "types" / name
        srcs = [pin(d / f"old{i}.pdf", rotated(src / "old.pdf", i, truth)) for i in range(4)]
        payload[name] = [*srcs, pin(d / "new.pdf", (src / "new.pdf").read_bytes())]
    print("controls", pin(base / "types.json", payload), flush=True)


def read_case(doc, pdf, turn, entry):
    key = "case-0001"
    status = "held"
    if pdf.exists():
        with fitz.open(pdf) as exported:
            assert len(doc) == len(exported)
            for page in exported:
                assert doc[page.number].get_text() == page.get_text()
                for a in page.annots():
                    assert status == "held" and all(attributes(a, key, turn).values())
                    place = grade.location(key, doc, {}, page.number, grade.rects(a))
                    status = grade.evaluate("mark", entry, place, "automatic")["result"]
    return status


def check(pairs):
    record = {}
    counts = {key:Counter() for key in TYPES}
    for name, src in sorted(pairs.items()):
        entry = read(src / "truth.json")["case-0001"]
        k = entry["kind"]
        record[name] = {}
        with fitz.open(src / "new.pdf") as doc:
            for turn in range(4):
                dest = base / "runs" / name / str(turn)
                receipt = read(dest / "run.json")
                assert receipt["qa"] == LINE_QA
                mark = expected("case-0001", turn)[0]
                assert receipt["kind"] == mark
                out = dest / "raw.pdf"
                assert receipt["raw"] == (sha(out) if out.exists() else None)
                result = read_case(doc, out, turn, entry)
                assert (result != "held") == receipt["selected"]
                counts[mark][k, result] += 1
                record[name][mark] = result
    for mark, numbers in counts.items():
        print(mark, sorted(numbers.items()))
    print("mismatches", [(k,q) for k,q in record.items() if len(set(q.values())) > 1][:12])
    print("unsafe", [(k,q) for k,q in record.items() if "unsafe" in q.values()][:12])
    print(pin(base / "controls-out.json", record))


if __name__ == "__main__":
    assert fitz.VersionBind == "1.26.5"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", type=Path, nargs="+")
    parser.add_argument("--stage", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--baseline", action="store_true")
    args = parser.parse_args()
    if args.baseline:
        LINE_QA = "e8db5913aa584ce556684541b1b517b046c9c7fd2d6f63bbb312b6865edb9de3"
    pairs = originals(args.folders)
    stage(pairs)
    if not args.stage:
        if not args.check:
            reader = "PageFerry-Folio.html" if args.baseline else "PageFerry-Marks.html"
            assert sha(root / "qa" / reader) == LINE_QA
            flags = ["--baseline"] if args.baseline else []
            subprocess.run(["node", here / "mark-checks.mjs", base, *flags], check=True)
        check(pairs)
