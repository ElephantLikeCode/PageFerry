"""Recount the fixed journal evaluation and its earlier controls without the PDFs.

Use --verify to read every saved PDF for one group and require exactly
the same placement, section and secondary-reader records as in the table.
"""
import argparse
from collections import Counter
from pathlib import Path
import sys

from folio_counterresults import unflagged
from folio_leafreader import MATCHERS, MODES as METHODS, READY, STUDY
from folio_printreadback import MODES, differences, inspect, verify_row
from folio_printstudy import GROUPS, LEDGER, TABLE as PRINT, TASKS, paper_interval, recount
from folio_reportstudy import KNOWN
from folio_termresults import ROOT, read, sha

FORMAT = "pageferry-leaves-1"
FILE = ROOT / "docs/folio/leaves.json"
TABLE = "50f480be74a2cd8ab8926b51c7707e8da09a16e4ee9b331ed991a20ac0b9ebc5"
SETS = {k: GROUPS[k] for k in READY if k != "fresh"}
SETS["fresh"] = ("gu", 72)
STRATA = ("v1-v3", "v2-v3", "v1-v2")


def check_reference(before, row):
    """Prove the same input, Gamma decisions, PDFium masks and Print placements."""
    if "kind" not in before:
        assert before == row
        return
    for field in ("kind", "flags", "gammaFlags", "gamma", "gammaAll"):
        assert row.get(field) == before.get(field), field
    for mode in ("trial", "trialAll", "gamma", "gammaAll"):
        for prop in ("", "IntoReply", "Tails"):
            moved = mode.replace("trial", "base")
            assert before.get(mode + prop) == row.get(moved + prop), (mode, prop)
    if "pdfium" in before:
        for code in ("input", "before", "after", "gamma", "gammaAll", "trial", "trialAll"):
            assert before["pdfium"][code] == row["pdfium"][code.replace("trial", "base")]


def comparison(rows, sections=()):
    """Count by paper, without pooling the word and paragraph tasks."""
    edits, witnesses = Counter(), Counter()
    strata = [[] for _ in sections]
    accepted = Counter()
    for index, (key, row) in enumerate(sorted(rows.items())):
        if "kind" not in row:
            if sections:
                assert row == {"empty": True}
                strata[index // 24].append((0, 0))
            continue
        known = sum(t in KNOWN for t in row["kind"])
        gain = row["trial"].count("=") - row["base"].count("=")
        if sections:
            strata[index // 24].append((gain, known))
        for suffix in ("", "All"):
            for i in row.get("changed" + suffix, []):
                kind = row["kind"][i-1]
                code = row["base" + suffix][i-1] + row["trial" + suffix][i-1]
                edits[suffix or "default", kind, code] += 1
        if "pdfium" in row:
            for mode in MODES:
                for pos, label in differences(row, mode):
                    witnesses[mode, label] += 1
        for mode, values in dict({k: row[k] for k in MODES}, gammaPlain=unflagged(row)).items():
            for grade, kind in zip(values, row["kind"], strict=True):
                if kind in KNOWN and grade != ".":
                    accepted[mode, "placed"] += 1
                if grade == "=":
                    accepted[mode, "exact"] += 1
    if sections:
        assert all(len(bucket) == 24 for bucket in strata)
        for label, bucket in zip(sections, strata, strict=True):
            print(label, "net exact / eligible", sum(c for c, _ in bucket), sum(n for _, n in bucket),
                  "papers gaining/losing", sum(c > 0 for c, _ in bucket), sum(c < 0 for c, _ in bucket))
        print("change in percentage points, paired by article within stratum, 95%", paper_interval(strata))
    print("known exact / placed", {m: (accepted[m, "exact"], accepted[m, "placed"])
                                   for m in (*MODES, "gammaPlain")})
    print("edits", dict(edits), "PDFium disagreements", dict(witnesses))
    return edits, witnesses, accepted


def verify(group, src, base, trial, book):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    from folio_leafreader import readers
    assert fitz.VersionBind == "1.26.5"
    readers()
    for n, task in enumerate(TASKS):
        source = src[n]
        assert sha(source / "ready.json") == READY[group][task]
        lock = read(source / "ready.json")
        if group == "fresh":
            assert lock["source"] == STUDY
        saved = book["cohorts"][group][task]
        assert lock["task"] == task and set(lock["records"]) == set(saved)
        for key, item in sorted(lock["records"].items()):
            row = inspect(source, key, item, task, METHODS, MATCHERS,
                          base=base[n] if base else None, trial=trial[n] if trial else None)
            assert row == saved[key], (group, task, key)
            fitz.TOOLS.store_shrink(85)
            print(group, task, key, item.get("n", 0), flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", choices=SETS)
    for opt in ("inputs", "base", "trial"):
        cli.add_argument("--" + opt, type=Path, nargs=2, metavar=("WORDS", "ORDINARY"))
    args = cli.parse_args()
    assert __debug__ and sha(FILE) == TABLE and sha(LEDGER) == PRINT
    previous, book = read(LEDGER), read(FILE)
    assert book["format"] == FORMAT and book["registration"] == STUDY
    assert book["readers"] == MATCHERS and book["stamps"] == READY
    assert book["control"] == PRINT and previous["readers"]["pffoot29"] == MATCHERS["pffoot29"]
    assert set(book["cohorts"]) == set(SETS)
    if args.verify:
        assert args.inputs
        verify(args.verify, args.inputs, args.base, args.trial, book)
    else:
        assert not args.inputs and not args.base and not args.trial
    for group in SETS:
        tasks = book["cohorts"][group]
        assert set(tasks) == set(TASKS)
        for task, rows in tasks.items():
            for key, row in rows.items():
                if group != "fresh":
                    assert READY[group] == previous["stamps"][group]
                    check_reference(previous["cohorts"][group][task][key], row)
                if "kind" in row:
                    verify_row(row, task)
            recount(group, task, rows, roster=SETS[group])
            comparison(rows, STRATA if group == "fresh" else ())


if __name__ == "__main__":
    main()
