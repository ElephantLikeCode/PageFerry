"""Recheck unknown ordinary highlights against a second, weaker text rule.

These checks never replace the original reference. The rule has access to
the two inputs but not the exports. Equality of text or even agreement on
one location cannot validate the role or the meaning of a quotation.
Run with PF_LAB pointing to the prepared test/ordinary directory.
Use --leaves with the independent fresh/ordinary directory instead.
"""
import argparse
from collections import Counter
from pathlib import Path
import gc
import os

from folio_counterreader import LOCKS, METHODS, READER
from folio_witness import BoundaryIndex, assign, fitz, read, sha
from folio_termresults import export
import grade


def check(path, key, item, tally, methods=METHODS, reader=READER):
    pair = path / "pairs" / key
    assert item["status"] == "ok" and sha(pair / "lock.json") == item["lock"]
    info = read(pair / "lock.json")
    assert info["personal"] is False and info["group"] == "edition"
    assert sha(pair / "truth.json") == info["gold"]
    truth = read(pair / "truth.json")
    assert len(truth) == info["n"]
    files = [pair / "old.pdf", pair / "new.pdf"]
    assert [sha(p) for p in files] == info["input_sha256"]
    notes = sorted(truth.items())

    with fitz.open(files[0]) as a, fitz.open(files[1]) as b:
        old, new = BoundaryIndex(a), BoundaryIndex(b)
        witnesses = {
            i: assign(old, new, spec)
            for i, (_, spec) in enumerate(notes) if spec["kind"] == "unknown"
        }
        cache = dict(enumerate(new.text))
        for label in ("trial", "gamma"):
            name = methods[label]
            out = path / "outputs" / name / key
            run = read(out / "run.json")
            assert run["ok"] and run["key"] == key and run["tool"] == name
            assert run["input_sha256"] == info["input_sha256"]
            if label == "trial":
                assert run["qa"] == reader
            pdf = out / "raw.pdf"
            assert (sha(pdf) if pdf.is_file() else None) == run["out"].get(pdf.name)
            marks, locations, _ = export(grade, pdf, truth, b, cache, label)
            for i, (hit, why) in witnesses.items():
                ref, spec = notes[i]
                counts = tally[label]
                if locations[i] is None:
                    assert marks[i] == "."
                    counts["held"] += 1
                    continue
                assert marks[i] == "+"
                page, pts = locations[i]
                before = grade.at(old.text[spec["source"]], spec["before"])
                after = grade.at(new.text[page], pts)
                counts["written"] += 1
                counts["same characters"] += int(before == after)
                if hit is None:
                    counts["no witness"] += 1
                    counts[why] += 1
                elif (hit["page"], hit["after"]) == locations[i]:
                    counts["agree"] += 1
                else:
                    counts["disagree"] += 1
                if hit is None or (hit["page"], hit["after"]) != locations[i]:
                    print(label, key, ref, why if hit is None else "disagree")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--leaves", action="store_true", help="Use the later 72-paper set")
    args = parser.parse_args()
    folder = Path(os.environ["PF_LAB"]).resolve()
    assert __debug__ and fitz.VersionBind == "1.26.5"
    prefix, n, digest = "gd", 2000, LOCKS["test"]["ordinary"]
    methods, reader = METHODS, READER
    if args.leaves:
        from folio_leafreader import READY, MODES, MATCHERS
        prefix, n, digest = "gu", 2060, READY["fresh"]["ordinary"]
        methods, reader = MODES, MATCHERS[MODES["trial"]]
    assert sha(folder / "ready.json") == digest
    rows = read(folder / "ready.json")["records"]
    assert sorted(rows) == [f"{prefix}{i:02}" for i in range(1, 73)]
    tally = {k: Counter() for k in ("trial", "gamma")}
    for key, row in sorted(rows.items()):
        check(folder, key, row, tally, methods, reader)
        gc.collect()
        fitz.TOOLS.store_shrink(100)
    for label, t in tally.items():
        assert t["held"] + t["written"] == n
        assert t["agree"] + t["disagree"] + t["no witness"] == t["written"]
        print(label, dict(t))


if __name__ == "__main__":
    main()
