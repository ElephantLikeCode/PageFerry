"""Count the locked two-reader experiment, always keeping both tasks apart.

Requires only Python for the released tables. --verify rereads the actual PDFs
using the pinned local dependencies and compares the entire per-case matrix.
No quotations, coordinates, input names, or annotation bodies leave the lab.
"""
from collections import Counter
from pathlib import Path
import argparse
import re
import sys

from folio_paired import ROOT, TYPES, read, sha

REPORT = ROOT / "docs/folio/terms.json"
VERSION = "pageferry-words-1"
LABELS = {"base": "pfreader13", "trial": "pfterm01", "gamma": "gamma"}
MODES = [name + suffix for name in LABELS for suffix in ("", "All")]
KEYS = [f"fz{i:02}" for i in range(1, 61)]


def continuations(grade, path, truth, selected, extra):
    """Account for the second half of a cross-page markup without grading it."""
    import fitz
    positions = read(path.with_name("positions.json"))
    expected = Counter()
    heads = {}
    for row in positions:
        note = row["note"]
        if not selected.get(note) or not row["opts"]:
            continue
        first = row["opts"][0]
        tail = first["to"].get("tail")
        if not tail:
            continue
        assert truth[note]["kind"] == "unknown" and first["continuation"] == tail
        page = first["to"]["page"]
        (hit, body, _), = selected[note]
        assert body and hit[0] == page and hit[1] and tail["page"] == page + 1
        assert note not in heads
        heads[note] = page
        expected[tail["page"]] += 1
    assert dict(extra) == ({"unmapped_Highlight": sum(expected.values())} if expected else {})
    if expected:
        found = Counter()
        with fitz.open(path) as doc:
            for page in doc:
                for annot in page.annots():
                    if annot.info["content"]:
                        continue
                    assert annot.type[1] == "Highlight"
                    assert annot.info["id"].startswith("PageFerry-continued-")
                    assert all(r.is_valid and not r.is_empty and r.intersects(page.rect)
                               for r in grade.rects(annot))
                    found[page.number] += 1
        assert found == expected
    return [i for i, key in enumerate(sorted(truth), 1) if key in heads]


def export(grade, path, truth, doc, cache, mode):
    from folio_linegrade import classify
    found, extra = grade.read_export(path, doc, cache, truth)
    across = []
    if mode in ("baseAll", "trialAll"):
        across = continuations(grade, path, truth, found, extra)
    else:
        assert not extra, (path, extra)
    marks, locations = [], []
    for k, item in sorted(truth.items()):
        hit = found.get(k, [])
        assert not hit or len(hit) == 1 and hit[0][1] and not hit[0][2]
        pos = hit[0][0] if hit else None
        assert pos is None or pos[0] >= 0
        locations.append(pos)
        if TYPES[item["kind"]] in "EU":
            marks.append("+" if pos else ".")
        else:
            marks.append(classify(grade, cache, item, pos))
    return "".join(marks), locations, across


def isolated_check(grade, pair, files, truth, row, doc):
    """PDFium checks the entire isolated-word experiment independently."""
    import fitz
    import pypdfium2
    from folio_pdfium import readback
    assert str(pypdfium2.PDFIUM_INFO) == "156.0.8076.0"
    with fitz.open(pair / "old.pdf") as src:
        marks, source = readback(grade, src, pair / "old.pdf", truth, "before")
    assert marks == "=" * len(truth)
    for mode, folder in files.items():
        path = folder / "raw.pdf"
        if not path.exists():
            assert set(row[mode]) == {"."}
            continue
        marks, text = readback(grade, doc, path, truth, "after")
        assert len(marks) == len(row[mode])
        for i, (first, second) in enumerate(zip(row[mode], marks)):
            assert (first == "=") == (second == "=")
            assert (first == ".") == (second == ".")
            if second == "=":
                assert source[i] != "!" and text[i] != "!"


def compare(folder, key, item, readers, task, *, labels=LABELS, trial=None, base=None,
            word_check=isolated_check):
    import fitz
    import grade
    pair = folder / "pairs" / key
    assert item["status"] == "ok" and sha(pair / "lock.json") == item["lock"]
    lock = read(pair / "lock.json")
    assert lock["personal"] is False and sha(pair / "truth.json") == lock["gold"]
    assert lock["input_sha256"] == [sha(pair / f) for f in ("old.pdf", "new.pdf")]
    truth = read(pair / "truth.json")
    assert len(truth) == item["n"] == lock["n"]
    row = {"kind": "".join(TYPES[t["kind"]] for _, t in sorted(truth.items()))}
    if task == "words":
        row["flags"] = item["flags"]
    loc, cache = {}, {}
    files = {label: folder / "outputs" / tool / key for label, tool in labels.items()}
    if base is not None:
        files["base"] = base / key
    if trial is not None:
        files["trial"] = trial / key
    with fitz.open(pair / "new.pdf") as doc:
        for label, tool in labels.items():
            out = files[label]
            run = read(out / "run.json")
            assert run["ok"] and run["key"] == key and run["tool"] == tool
            assert run["input_sha256"] == lock["input_sha256"]
            if tool in readers:
                assert run["qa"] == readers[tool]
            for file in ("raw.pdf", "suggested.pdf", "positions.json" if tool in readers else "flags.json"):
                path = out / file
                if file.endswith(".json"):
                    assert path.is_file()
                assert (sha(path) if path.exists() else None) == run["out"].get(file)
            for suffix, pdf in (("", "raw.pdf"), ("All", "suggested.pdf")):
                mode = label + suffix
                row[mode], loc[mode], extra = export(grade, out / pdf, truth, doc, cache, mode)
                if extra:
                    row[mode + "Tails"] = extra
        if task == "words":
            word_check(grade, pair, files, truth, row, doc)
    for suffix in ("", "All"):
        diff = [i for i, (x, y) in enumerate(zip(loc["base"+suffix], loc["trial"+suffix]), 1) if x != y]
        if diff:
            row["changed"+suffix] = diff
    fitz.TOOLS.store_shrink(75)
    return row


def verify(words, ordinary):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    from folio_termreader import READY, BASELINE, EXTENSION
    assert fitz.VersionBind == "1.26.5"
    readers = {"pfreader13": BASELINE, "pfterm01": EXTENSION}
    table = {"format": VERSION, "readers": readers, "tasks": {}}
    for task, folder in (("words", words), ("ordinary", ordinary)):
        assert sha(folder / "ready.json") == READY[task]
        plan = read(folder / "ready.json")
        assert plan["task"] == task and sorted(plan["records"]) == KEYS
        result = table["tasks"][task] = {}
        for key, item in plan["records"].items():
            result[key] = compare(folder, key, item, readers, task)
            print(task, key, item["n"], flush=True)
    return table


def report(data):
    assert __debug__ and data["format"] == VERSION
    assert sorted(data["tasks"]) == ["ordinary", "words"]
    for task in ("words", "ordinary"):
        cases = data["tasks"][task]
        assert sorted(cases) == KEYS
        rows = Counter()
        differences = Counter()
        revisions = Counter()
        tails = Counter()
        print(task)
        for key, row in cases.items():
            n = len(row["kind"])
            assert n and all(len(row[name]) == n for name in MODES)
            assert re.fullmatch("[PJ]+" if task == "words" else "[PJUE]+", row["kind"])
            flags = row["flags"] if task == "words" else row["kind"]
            assert len(flags) == n and (task != "words" or re.fullmatch("[RAMDKS]+", flags))
            batch = "acl" if key <= "fz12" else "v2-v3" if key <= "fz36" else "v1-v2"
            for mode in MODES:
                for i in row.get(mode+"Tails", []):
                    assert mode in ("baseAll", "trialAll")
                    assert row["kind"][i-1] == "U" and row[mode][i-1] == "+"
                    tails[mode] += 1
            for i, (kind, flag) in enumerate(zip(row["kind"], flags), 1):
                for mode in MODES:
                    mark = row[mode][i-1]
                    known = kind in "PJ"
                    assert mark in ("=.~!hH" if known else "+.")
                    for scope in [flag] + (["known", batch] if known else []):
                        rows[scope, mode, mark] += 1
                for suffix in ("", "All"):
                    a, b = row["base"+suffix][i-1], row["trial"+suffix][i-1]
                    if i in row.get("changed"+suffix, []):
                        assert a != "." or b != "."
                        revisions[suffix or "auto", flag, a, b] += 1
                        print("changed", key, i, suffix or "auto", flag, a, b)
                    else:
                        assert a == b
            delta = row["trial"].count("=") - row["base"].count("=")
            differences[(delta > 0)-(delta < 0)] += 1
        assert sum(v for (g,m,_),v in rows.items() if g in {"known","U","E"} and m=="base") == (
            635 if task == "words" else 3185)
        print("scope", *MODES, "  (= / other / held, or written / held for E and U)")
        for group in ["known","acl","v2-v3","v1-v2", *("RAMDKS" if task == "words" else "PJUE")]:
            def count(mode):
                c = Counter({s:rows[group,mode,s] for s in "=~!hH+."})
                return (f"{c['+']}/{c['.']}" if group in "EU" else
                        f"{c['=']}/{sum(c[k] for k in '~!hH')}/{c['.']}")
            print(group, *(count(mode) for mode in MODES))
        print("missing only a terminal dash", {m: sum(rows["known",m,z] for z in "hH") for m in MODES})
        print("paired papers", dict(differences), "continuations", dict(tails), "changes", dict(revisions))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", type=Path, nargs=2, metavar=("WORDS", "ORDINARY"))
    args = parser.parse_args()
    assert __debug__ and sha(REPORT) == "dcdd7e9847dde6355f745954e078ed309ac8c26be2fb24f59db8446c75a48fef"
    study = read(REPORT)
    if args.verify:
        assert verify(*args.verify) == study
    report(study)
