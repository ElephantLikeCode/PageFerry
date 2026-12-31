"""Recheck published XML roles for a fixed sample without relabelling a score.

Offline by default. Provide all directories to repeat from PDFs and XML.
The optional fetch flag downloads only public publisher files to XML.
"""
import argparse
from collections import Counter
from pathlib import Path
import gc
import hashlib
import re
import time
import urllib.request

from folio_leafreader import MATCHERS, READY, STUDY
from folio_leafstudy import FILE, TABLE, TASKS
from folio_sections import OUTPUT as SECTIONS, PIN as HEADING_PIN
from folio_termresults import ROOT, export, read, sha
from folio_xmlwindow import classify, unpack

REV = "89687cf9fe0a32e540102b8824698307dfa37bf3"
SOURCE = f"https://raw.githubusercontent.com/elifesciences/elife-article-xml/{REV}/preprints"
OUTPUT = ROOT / "docs/folio/origins.json"
PIN = "84de780faba1b7192951594ab7229806fda27522b01e1736325bc0f4a1a639fa"
FORMAT = "pageferry-origins-1"
READERS = {"trial": "pffoot31", "trialAll": "pffoot31", "gamma": "gamma"}


def articles(path, pair, fetch=False, digests=None):
    article = pair["article"]
    assert re.fullmatch("[0-9]{5,7}", article)
    versions = sorted(pair["blobs"])
    assert versions in [["1", "2"], ["2", "3"], ["1", "3"]]
    parts, stamps = [], []
    for i, version in enumerate(versions):
        name = f"elife-preprint-{article}-v{version}.xml"
        file = path / name
        if not file.exists() and fetch:
            assert digests and len(digests) == 2
            time.sleep(0.4)
            req = urllib.request.Request(f"{SOURCE}/{name}", headers={
                "User-Agent": "PageFerry-publication-crosscheck/1.0"})
            with urllib.request.urlopen(req, timeout=60) as stream:
                data = stream.read(400_001)
            assert hashlib.sha256(data).hexdigest() == digests[i]
            with file.open("xb") as dest:
                dest.write(data)
        assert not file.is_symlink() and file.stat().st_size <= 400_000
        data = file.read_bytes()
        stamp = hashlib.sha256(data).hexdigest()
        if digests:
            assert stamp == digests[i]
        stamps.append(stamp)
        parts.append(unpack(data, article, version))
    return parts, stamps


def saved(pair, truth, expected, key, lock, raw):
    import fitz
    import grade
    positions = {}
    with fitz.open(pair / "new.pdf") as pdf:
        for mode, code in READERS.items():
            directory = pair.parents[1] / "outputs" / code / key
            receipt = read(directory / "run.json")
            assert receipt["ok"] and receipt["tool"] == code and receipt["key"] == key
            assert receipt["input_sha256"] == lock["input_sha256"]
            if code in MATCHERS:
                assert receipt["qa"] == MATCHERS[code]
            path = directory / ("suggested.pdf" if mode == "trialAll" else "raw.pdf")
            assert path.exists() == (path.name in receipt["out"])
            if path.exists():
                assert sha(path) == receipt["out"][path.name]
            marks, locations, _ = export(grade, path, truth, pdf, dict(enumerate(raw)), mode)
            assert marks == expected[mode]
            positions[mode] = locations
    return positions


def examine(folder, key, row, expected, data):
    import fitz
    from folio_witness import BoundaryIndex, assign
    assert fitz.VersionBind == "1.26.5"
    pair = folder / "pairs" / key
    assert row["status"] == "ok" and sha(pair / "lock.json") == row["lock"]
    lock = read(pair / "lock.json")
    assert lock["group"] == "edition" and lock["personal"] is False
    assert sha(pair / "truth.json") == lock["gold"]
    truth = read(pair / "truth.json")
    assert row["n"] == len(truth) == len(expected["kind"])
    files = (pair / "old.pdf", pair / "new.pdf")
    assert [sha(x) for x in files] == lock["input_sha256"]
    with fitz.open(files[0]) as a, fitz.open(files[1]) as b:
        old, new = BoundaryIndex(a), BoundaryIndex(b)
    exports = saved(pair, truth, expected, key, lock, new.text)
    locations = {"source": [], "reference": [], "witness": [], **exports}
    for _, spec in sorted(truth.items()):
        locations["source"].append((spec["source"], spec["before"]))
        if spec["kind"] == "unknown":
            witness, _ = assign(old, new, spec)
            locations["reference"].append(None)
            locations["witness"].append((witness["page"], witness["after"]) if witness else None)
        else:
            locations["reference"].append((spec["page"], spec["after"]))
            locations["witness"].append(None)
    results, found = {}, {}
    for name, positions in locations.items():
        first = name == "source"
        book = old if first else new
        results[name] = []
        for i, pos in enumerate(positions):
            k = (first, repr(pos))
            if k not in found:
                found[k] = classify(data[0 if first else 1], book.text, pos)
            # A cross-page note is one item. This audit never scores a
            # partial location or silently classifies just the first page.
            value = "?" if i + 1 in expected.get(name + "Tails", []) else found[k]
            results[name].append(value)
    return results


def inputs(path, folders):
    assert sha(path / "plan.json") == STUDY
    pairs = read(path / "plan.json")["choices"]
    assert sorted(pairs) == [f"gu{i:02d}" for i in range(1, 73)]
    records = {}
    for task, folder in zip(TASKS, folders, strict=True):
        manifest = folder / "ready.json"
        assert sha(manifest) == READY["fresh"][task]
        records[task] = read(manifest)["records"]
        assert set(records[task]) == set(pairs)
    return pairs, records


def destination(value):
    if value == ".":
        return "held"
    if value == "R":
        return "report"
    if value == "Q":
        return "quote"
    if value != "?" and set(value) <= set("AQX"):
        return "reply"
    if "R" in value and not set(value).isdisjoint("AQX"):
        return "both"
    if value == "?":
        return "unknown"
    return "other"


def recount(book, labels, sections):
    assert book["format"] == FORMAT and book["revision"] == REV
    assert book["inputs"] == READY["fresh"]
    assert set(book["papers"]) == set(labels["words"]) == set(labels["ordinary"])
    for task in TASKS:
        matrix = Counter()
        entries = Counter()
        alternatives = Counter()
        control = Counter()
        labels_seen = set()
        for key, payload in sorted(book["papers"].items()):
            stamps = payload["digests"]
            assert len(stamps) == 2 and all(re.fullmatch("[0-9a-f]{64}", d) for d in stamps)
            labels_seen.update(stamps)
            row, saved = labels[task][key], sections[task][key]
            marks = payload[task]
            assert set(marks) == set(READERS) | {"source", "reference", "witness"}
            n = len(row["kind"])
            assert all(len(s) == n for s in marks.values())
            for i, kind in enumerate(row["kind"]):
                old = marks["source"][i]
                assert old != "."
                assert (marks["reference"][i] == ".") == (kind == "U")
                assert kind == "U" or marks["witness"][i] == "."
                entries["all"] += 1
                entries["indexed"] += int(old != "?")
                entries["report"] += int(old == "R")
                for name in READERS:
                    value = marks[name][i]
                    assert (value == ".") == (row[name][i] == ".")
                    if old == "R":
                        matrix[name, destination(value)] += 1
                        if row["trial"][i] != "." and row["gamma"][i] != ".":
                            control[name, destination(value)] += 1
                for name in marks:
                    value = marks[name][i]
                    assert value in {".", "?"} or (value and value == "".join(sorted(set(value)))
                        and set(value) <= set("ABDEFQRX"))
                if kind in "PJ" and saved["source"][i] == "R" and saved["reference"][i] == "A":
                    alternatives[destination(marks["reference"][i])] += 1
        assert len(labels_seen) == 144
        print(task, dict(entries), "literal report to reply", dict(alternatives))
        for method in READERS:
            counts = {k: v for (m, k), v in sorted(matrix.items()) if m == method}
            same = {k: v for (m, k), v in sorted(control.items()) if m == method}
            assert sum(counts.values()) == entries["report"]
            print(method, counts, "both defaults wrote", same)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", nargs=4, type=Path,
                        metavar=("PAIRS", "WORDS", "ORDINARY", "XML"))
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    assert __debug__ and sha(FILE) == TABLE and sha(OUTPUT) == PIN
    assert sha(SECTIONS) == HEADING_PIN
    if args.fetch and not args.verify:
        parser.error("--fetch requires --verify")
    labels = read(FILE)["cohorts"]["fresh"]
    book = read(OUTPUT)
    recount(book, labels, read(SECTIONS)["roles"])
    if args.verify:
        path, words, ordinary, xml = args.verify
        if args.fetch:
            xml.mkdir(exist_ok=True, parents=True)
        pairs, records = inputs(path, [words, ordinary])
        for key, pair in sorted(pairs.items()):
            frozen = book["papers"][key]
            data, _ = articles(xml, pair, args.fetch, frozen["digests"])
            for task, folder in zip(TASKS, [words, ordinary], strict=True):
                checked = examine(folder, key, records[task][key], labels[task][key], data)
                assert checked == frozen[task], (task, key)
                print("verified", task, key, flush=True)
                gc.collect()
                import fitz
                fitz.TOOLS.store_shrink(100)


if __name__ == "__main__":
    main()
