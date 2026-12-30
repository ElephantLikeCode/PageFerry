"""Compare the archived and current local HTML builds by reopening their exports.

The default command only needs this repository and Python. Supply three
directories to verify real output PDFs prepared using folio-paired.mjs.
No PDF, excerpt, annotation text or filename is put in the public report.
"""

from collections import Counter
from pathlib import Path
import argparse
import hashlib
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs/folio/revisions.json"
REPORT = ROOT / "docs/folio/paired.json"
STUDY = "5f1abc8a78b16f75b2a71f196565ada0255ac443d5c6639c46b0d473238acbea"
READERS = [
    ["before", "822bcbabbef3a3741eb79df8e181a845de78e90540922e590ceaaff3bdeb90f6"],
    ["after", "5cd8f63e93b11d34237ecd2e0dd2ca070584cf8ddcb95ebffcb91da3c33b9fc5"],
]
TYPES = {"printed": "P", "joined": "J", "editorial": "E", "unknown": "U"}


def read(file):
    return json.loads(file.read_bytes())


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def papers():
    assert __debug__ and sha(SOURCE) == STUDY
    plan = read(SOURCE)
    out = {}
    for arm in plan["arms"].values():
        for row in arm["papers"]:
            key = row["key"]
            assert re.fullmatch(r"f[wx]\d\d", key) and key not in out
            out[key] = row
    assert len(out) == 116
    return out


def grade_copy(grade, output, item, truth, document, cache):
    assert "failed" not in item
    if item["count"] == 0:
        assert not output.exists()
        hits = {}
    else:
        assert sha(output) == item["output"]
        hits, unexplained = grade.read_export(output, document, cache, truth)
        assert not unexplained, (output.stem, unexplained)
        assert len(hits) == item["count"]
    positions = []
    codes = []
    for key, case in sorted(truth.items()):
        found = hits.get(key, [])
        assert not found or len(found) == 1 and found[0][1] and not found[0][2]
        location = found[0][0] if found else None
        positions.append(location)
        record = grade.evaluate("automatic", case, location, "browser")
        kind = record["result"]
        assert kind not in {"invalid", "failed", "duplicate"}
        codes.append({"exact": "=", "defer": ".", "unsafe": "?", "disjoint": "d"}.get(kind, "!"))
    return "".join(codes), positions


def verify(data, acl, elife, folder):
    import fitz
    # The geometry helper is shared with the page permutation suite.
    sys.path.insert(0, str(ROOT / "tests"))
    import grade

    assert fitz.VersionBind == "1.26.5"
    head = read(folder / "study.json")
    assert head == {"readers": READERS, "study": STUDY}
    records = {"format": "pageferry-paired-1", **head, "rows": {}}
    for key, row in data.items():
        src = (acl if key.startswith("fw") else elife) / "pairs" / key
        result = read(folder / (key + ".json"))
        assert result["key"] == key and result["inputs"] == row["inputs"]
        assert result["gold"] == sha(src / "truth.json")
        inputs = [sha(src / name) for name in ("old.pdf", "new.pdf")]
        assert hashlib.sha256("".join(inputs).encode()).hexdigest() == row["inputs"]
        truth = read(src / "truth.json")
        assert sorted(truth) == [f"case-{i+1:04d}" for i in range(len(row["kinds"]))]
        assert row["kinds"] == "".join(TYPES[truth[k]["kind"]] for k in sorted(truth))
        with fitz.open(src / "new.pdf") as doc:
            cache = {}
            (before, old), (after, new) = [
                grade_copy(grade, folder / f"{key}-{label}.pdf", result[label], truth, doc, cache)
                for label, _ in READERS
            ]
        # Including unknowns, compare ordered page + glyph locations for all
        # notes present in both exports. The reference is never reassigned.
        changed = [i for i, (a, b) in enumerate(zip(old, new), 1)
                   if a is not None and b is not None and a != b]
        assert after == row["desk"], (key, after, row["desk"])
        records["rows"][key] = [before, changed]
    return records


def report(data, table):
    assert table["format"] == "pageferry-paired-1" and table["study"] == STUDY
    assert table["readers"] == READERS and table["rows"].keys() == data.keys()
    groups = Counter()
    pairs = Counter()
    marks = Counter()
    for key, row in data.items():
        old, changed = table["rows"][key]
        new = row["desk"]
        kinds = row["kinds"]
        assert len(kinds) == len(old) == len(new)
        assert re.fullmatch("[=.?d!]+", old) and re.fullmatch("[=.?d!]+", new)
        assert sorted(set(changed)) == changed
        assert all(1 <= i <= len(new) and "." not in [old[i-1], new[i-1]] for i in changed)
        batch = "later" if key.startswith("fx") else "workshops" if int(key[2:]) <= 27 else "annual"
        diff = 0
        for i, (kind, a, b) in enumerate(zip(kinds, old, new), 1):
            assert kind in "PJUE"
            for label in (batch, "total"):
                groups[label, kind, a, b] += 1
                marks[label, "different output ranges"] += i in changed
            if kind in "PJ":
                diff += (b == "=") - (a == "=")
            if a != b or i in changed:
                print(key, i, kind, a, b, "range" if i in changed else "")
        for label in (batch, "total"):
            pairs[label, (diff > 0) - (diff < 0)] += 1
    assert sum(n for (s, *_), n in groups.items() if s == "total") == 6247
    for label in ("workshops", "annual", "later", "total"):
        print(label, "improved / same / decreased", *(pairs[label, i] for i in (1, 0, -1)))
        for kind in "PJUE":
            print(kind, {a+b: v for (g, c, a, b), v in sorted(groups.items()) if (g, c) == (label, kind)})
        print("both written but different glyph ranges", marks[label, "different output ranges"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", nargs=3, type=Path, metavar=("ACL", "ELIFE", "OUTPUT"))
    args = parser.parse_args()
    data = papers()
    table = read(REPORT)
    if args.verify:
        assert verify(data, *args.verify) == table
    report(data, table)


if __name__ == "__main__":
    main()
