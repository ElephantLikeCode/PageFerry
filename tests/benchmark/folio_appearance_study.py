"""Offline, exploratory appearance check, independent of the placement table.

For a complete audit supply the external WORDS folder with --verify. No
PDF reader or NumPy installation is required for the default recount.
"""
import argparse
from collections import Counter
from pathlib import Path

import folio_appearance as isolated
import folio_backlight as background
from folio_leafreader import MATCHERS, READY
from folio_leafstudy import FILE, TABLE
from folio_termresults import ROOT, read, sha

OUTPUT = ROOT / "docs/folio/appearance.json"
PIN = "9d7dba8145d7499deae82a72c1b7ca129c947e551f2a213e87027711825968b0"
FORMAT = "pageferry-appearance-1"
MEASURES = {"ink": isolated, "page": background, "viewer": background}
FIELDS = {k: list(m.FIELDS) for k, m in MEASURES.items()}
SCALES = list(isolated.SCALES)


def check_value(mode, value):
    if isinstance(value, str):
        assert value in MEASURES[mode].CODES
        return
    assert len(value) == len(FIELDS[mode])
    assert all(type(n) is int and n >= 0 for n in value)
    assert value[0] <= value[1] and value[1] > 0
    assert value[6] <= value[5] and value[7] <= 10000
    assert (value[7] >= 2500) == bool(value[5])
    assert value[3] <= value[2]
    if mode == "ink":
        assert value[9] in range(1, 256) and value[10] in (0, 1)
    else:
        assert value[5] <= value[4]


def count_pair(stats, mode, pair):
    stats["marks"] += 1
    assert len(pair) == len(SCALES)
    for scale, value in zip(SCALES, pair, strict=True):
        check_value(mode, value)
        if isinstance(value, str):
            stats[f"{scale}x {value}"] += 1
        else:
            stats[f"{scale}x spill"] += int(value[5] > 0)
    if any(isinstance(v, str) for v in pair):
        stats[next(v for v in pair if isinstance(v, str))] += 1
        return
    stats["both"] += 1
    stats["spill"] += int(all(v[5] for v in pair))
    stats["other_line"] += int(all(v[6] for v in pair))
    # A different site within the word can trigger the two readings.
    for cut in (1000, 5000):
        stats[f"spill {cut // 100}%"] += int(all(v[7] >= cut for v in pair))
    if mode == "ink":
        stats["faint"] += int(all(v[2] for v in pair))
        stats["absent"] += int(all(v[3] for v in pair))
        stats["coverage >= 99%"] += int(all(100*v[0] >= 99*v[1] for v in pair))
        stats["has AP entry"] += int(all(v[10] for v in pair))


def recount(labels, out):
    """Condition the paired comparison on the two actual output records."""
    assert out["format"] == FORMAT and out["words"] == READY["fresh"]["words"]
    assert out["scales"] == SCALES and out["fields"] == FIELDS
    results = out["values"]
    assert set(results) == set(labels)
    totals = {}
    for key, row in sorted(labels.items()):
        matrix = results[key]
        assert set(matrix) == set(MEASURES)
        for columns in matrix.values():
            assert set(columns) == set(isolated.METHODS)
            assert all(len(col) == len(row["kind"]) for col in columns.values())
        for suffix in ("", "All"):
            names = ("trial"+suffix, "gamma"+suffix)
            for index in range(len(row["kind"])):
                joint = all(row[name][index] == "=" for name in names)
                omissions = set()
                for mode, columns in matrix.items():
                    for name in names:
                        pair = columns[name][index]
                        if mode == "ink":
                            assert (row[name][index] == ".") == (pair == ["missing"] * len(SCALES))
                            count_pair(totals.setdefault(("entire", mode, name), Counter()), mode, pair)
                        else:
                            assert (pair is not None) == joint
                            if joint:
                                omissions.add(tuple(v if isinstance(v, str) else "" for v in pair))
                        if joint:
                            count_pair(totals.setdefault(("shared", mode, name), Counter()), mode, pair)
                if joint and any("other_mark" in reasons for reasons in omissions):
                    assert omissions == {("other_mark",) * len(SCALES)}
    for (scope, method, mode), counts in sorted(totals.items()):
        print(scope, method, mode, dict(counts))
    return totals


def verify(folder, labels, out):
    assert sha(folder / "ready.json") == READY["fresh"]["words"]
    register = read(folder / "ready.json")["records"]
    assert set(register) == set(labels)
    for key, row in sorted(labels.items()):
        args = (folder / "pairs" / key, row, register[key], MATCHERS)
        saved = out["values"][key]
        assert isolated.inspect(*args) == saved["ink"], key
        assert background.inspect(*args, use_mupdf=True) == saved["page"], key
        assert background.inspect(*args) == saved["viewer"], key
        print("Reopened", key, flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", type=Path, metavar="WORDS")
    args = cli.parse_args()
    assert __debug__ and sha(FILE) == TABLE and sha(OUTPUT) == PIN
    labels = read(FILE)["cohorts"]["fresh"]["words"]
    out = read(OUTPUT)
    recount(labels, out)
    if args.verify:
        verify(args.verify, labels, out)


if __name__ == "__main__":
    main()
