"""Independent readback and aggregate counts for the targeted line-ending study.

Only --verify needs PyMuPDF, pypdfium2, and a local folder of reader output.
Neither reference ranges nor original papers are redistributed.
"""
from pathlib import Path
from collections import Counter
import argparse
import hashlib
import json
import re
import sys

from folio_paired import ROOT, READERS, read, sha

READY = "d4b566801a260df77bcfe48194aa8ade28ed4a5c9352b9f781ab94db584f84dc"
REPORT = ROOT / "docs" / "folio" / "lineends.json"
GROUPS = "RAMDKS"
METHODS = ["before", "after", "gamma", "accepted", "gammaAccepted"]
FORMAT = "pageferry-ends-1"


def classify(grade, cache, reference, actual):
    measurement = grade.evaluate("ink", reference, actual, "read")
    if measurement["result"] == "defer":
        return "."
    if measurement["result"] == "exact":
        return "="
    assert measurement["result"] not in {"failed", "invalid", "unsafe", "duplicate"}
    # Distinguish losing a single printed dash from any other substitution.
    if measurement["extra"] == 0 and measurement["missing"] == 1:
        p, pts = actual
        excluded = set(map(tuple, reference["after"])) - set(map(tuple, pts))
        (i, j), = excluded
        cells = cache[p][i][1]
        if j == len(cells)-1 and cells[j][0] in "-‐":
            return "h" if measurement["near"] else "H"
    return "~" if measurement["near"] else "!"


def score_pdf(grade, pdf, reference, doc, cache):
    assert pdf.is_file()
    found, unexplained = grade.read_export(pdf, doc, cache, reference)
    assert not unexplained, (pdf.name, unexplained)
    codes = []
    positions = []
    for key, record in sorted(reference.items()):
        hits = found.get(key)
        assert not hits or len(hits) == 1 and hits[0][1] and not hits[0][2]
        pos = hits[0][0] if hits else None
        codes.append(classify(grade, cache, record, pos))
        positions.append(pos)
    return "".join(codes), positions


def get_export(path, rec):
    assert "failed" not in rec
    if rec["count"] == 0:
        assert not path.exists()
        return None
    assert sha(path) == rec["output"]
    return path


def tool_files(folder, k, files, zero=False):
    run = read(folder / "run.json")
    assert run["ok"] and run["key"] == k and run["input_sha256"] == files
    if folder.parent.name == "pfreader13":
        assert run["qa"] == "1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1"
    pair = []
    for name in ("raw.pdf", "suggested.pdf"):
        if name == "raw.pdf" and zero and name not in run["out"]:
            assert not (folder / name).exists()
            index = folder / "positions.json"
            assert sha(index) == run["out"]["positions.json"]
            choices = read(index)
            assert choices and all(r["status"] != "same" for r in choices)
            pair.append(None)
            continue
        assert sha(folder / name) == run["out"][name]
        pair.append(folder / name)
    return pair


def verify_one(grade, readback, k, entry, source, ui, engines):
    import fitz

    folder = source / "pairs" / k
    assert sha(folder / "lock.json") == entry["lock"]
    lock = read(folder / "lock.json")
    assert not lock["personal"] and lock["n"] == entry["n"] == len(entry["flags"])
    files = [sha(folder / name) for name in ["old.pdf", "new.pdf"]]
    assert files == lock["input_sha256"] and hashlib.sha256("".join(files).encode()).hexdigest() == entry["inputs"]
    assert sha(folder / "truth.json") == entry["gold"] == lock["gold"]
    truth = read(folder / "truth.json")
    assert sorted(truth) == [f"case-{i:04d}" for i in range(1, len(truth)+1)]
    assert entry["flags"] == "".join(t["stratum"].lower() if t["wide"] else t["stratum"]
                                     for _, t in sorted(truth.items()))
    row = read(ui / (k + ".json"))
    assert row["key"] == k and row["inputs"] == entry["inputs"] and row["gold"] == entry["gold"]
    previous, current = [get_export(ui / f"{k}-{tag}.pdf", row[tag]) for tag, _ in READERS]
    quick, first = tool_files(engines / "pfreader13" / k, k, files, zero=current is None)
    standard, selected = tool_files(engines / "gamma" / k, k, files)
    blank = "." * len(truth)
    results = {"flags": entry["flags"]}
    with fitz.open(folder / "old.pdf") as old:
        origin, cross = readback(grade, old, folder / "old.pdf", truth, "before")
        assert "." not in origin
        results["source"] = origin
        results["sourceText"] = cross
    with fitz.open(folder / "new.pdf") as doc:
        cache = {}
        coords = {}
        for method, path in zip(METHODS, (previous, current, standard, first, selected)):
            if path is None:
                codes, positions = blank, [None] * len(truth)
            else:
                codes, positions = score_pdf(grade, path, truth, doc, cache)
            results[method] = codes
            if method in ("before", "after"):
                assert sum(p is not None for p in positions) == row[method]["count"]
                coords[method] = positions
            if method in ("after", "gamma"):
                # An absent export represents no writes. Use the blank PDF
                # only to compare how the independent parser reads the page.
                reread, plain = readback(grade, doc, path or folder / "new.pdf", truth, "after")
                assert "targetText" not in results or results["targetText"] == plain
                results["targetText"] = plain
                results[method + "View"] = reread
        # Check the instrumentation build against the real export per note.
        if quick is not None:
            assert score_pdf(grade, quick, truth, doc, cache) == (results["after"], coords["after"])
        else:
            assert current is None and results["after"] == blank
            indexes = read(engines / "pfreader13" / k / "positions.json")
            assert sorted(r["note"] for r in indexes) == sorted(truth)
        results["moved"] = [i for i, (p, q) in enumerate(zip(coords["before"], coords["after"]), 1)
                            if p is not None and q is not None and p != q]
    return results


def verify(source, ui, engines):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    import grade
    import pypdfium2
    from folio_pdfium import readback

    assert fitz.VersionBind == "1.26.5"
    assert str(pypdfium2.PDFIUM_INFO) == "156.0.8076.0"
    assert sha(source / "ready.json") == READY
    assert read(ui / "study.json") == {"readers": READERS, "study": READY}
    data = read(source / "ready.json")
    assert data["readers"] == [digest for tag, digest in READERS]
    table = {"format": FORMAT, "study": READY, "readers": READERS, "rows": {}, "omissions": {}}
    for k, entry in data["records"].items():
        if entry["status"] != "ok":
            table["omissions"][k] = entry["status"]
            continue
        row = verify_one(grade, readback, k, entry, source, ui, engines)
        print(k, len(row["flags"]), row["after"].count("="), flush=True)
        table["rows"][k] = row
    return table


def totals(table, scope, methods):
    pool = Counter()
    for row in table["rows"].values():
        for index, tag in enumerate(row["flags"]):
            if tag not in scope:
                continue
            pool["count"] += 1
            for field in methods:
                pool[field, row[field][index]] += 1
    print(scope, pool["count"], end="  ")
    for field in methods:
        exact, skipped = pool[field, "="], pool[field, "."]
        delta = pool["count"] - exact - skipped
        dash = pool[field, "h"] + pool[field, "H"]
        near = exact + pool[field, "~"] + pool[field, "h"]
        print(f"{field} {exact}/{delta}/{skipped} dash {dash} near {near}", end="  ")
    print()


def report(table):
    assert __debug__ and table["format"] == FORMAT and table["study"] == READY and table["readers"] == READERS
    rows = table["rows"]
    assert set(rows).isdisjoint(table["omissions"])
    assert set(rows).union(table["omissions"]) == {f"fy{n:02d}" for n in range(1, 71)}
    assert set(table["omissions"].values()) <= {"empty", "size"}
    paired = Counter()
    changes = Counter()
    alternate = Counter()
    keys = Counter()
    print("Omissions", table["omissions"])
    for key, row in rows.items():
        assert set(row) == set(METHODS + ["flags", "source", "sourceText", "targetText", "afterView", "gammaView", "moved"])
        flags = row["flags"]
        assert flags and set(flags.upper()) <= set(GROUPS) and max(Counter(flags.upper()).values()) <= 12
        n = len(flags)
        for tag in METHODS:
            assert len(row[tag]) == n and set(row[tag]) <= set("=.~!hH")
        for tag in ("source", "afterView", "gammaView"):
            assert len(row[tag]) == n and set(row[tag]) <= set("=.!")
        for tag in ("sourceText", "targetText"):
            assert len(row[tag]) == n and set(row[tag]) <= set("=h!")
            alternate[tag, "different text"] += row[tag].count("!")
            alternate[tag, "hyphen marked"] += row[tag].count("h")
        assert row["moved"] == sorted(set(row["moved"]))
        assert all(1 <= i <= n and "." not in (row["before"][i-1], row["after"][i-1]) for i in row["moved"])
        alternate["changed ranges"] += len(row["moved"])
        for i, (tag, a, b) in enumerate(zip(flags, row["before"], row["after"])):
            group = tag.upper()
            changes[group, a, b] += 1
            for method in ("after", "gamma"):
                first = row[method][i]
                second = row[method+"View"][i]
                assert (first == ".") == (second == ".")
                alternate[method, "both exact"] += first == second == "="
                alternate[method, "different verdict"] += (first == "=") != (second == "=")
                alternate[method, "both, matching text"] += (
                    first == second == "=" and row["sourceText"][i] != "!" and row["targetText"][i] != "!"
                    and row["source"][i] == "=")
        for group in ["all", "RAM", "DK", "S"]:
            pick = [i for i, tag in enumerate(flags) if group == "all" or tag.upper() in group]
            if pick:
                keys[group] += 1
                for method in ("before", "gamma"):
                    d = sum((row["after"][i] == "=") - (row[method][i] == "=") for i in pick)
                    paired[group, method, (d > 0) - (d < 0)] += 1
    print("rows", len(rows), "pairs with each class", dict(keys))
    for group in [GROUPS, "RAM", "DK", *GROUPS]:
        totals(table, group + group.lower(), METHODS)
    totals(table, GROUPS, METHODS[:2])
    totals(table, GROUPS.lower(), METHODS[:2])
    print("Transitions", dict(changes))
    print("By paper", dict(paired))
    print("PDFium", dict(alternate))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", nargs=3, type=Path, metavar=("TARGETED", "BROWSER", "ADAPTERS"))
    options = parser.parse_args()
    known = read(REPORT)
    if options.verify:
        assert verify(*options.verify) == known
    report(known)
