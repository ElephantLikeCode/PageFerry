"""Offline recount of all print samples and independent checks of the word exports.

The default command needs only the repository and Python. --verify reads the
original input locks and exported files in two external task folders.
"""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path
import random
import sys

from folio_counterresults import unflagged
from folio_printreadback import MODES, differences, inspect, verify_row
from folio_printset import EXCEPTIONS, catalogue, REGISTRATIONS
from folio_reportstudy import COHORTS as PREVIOUS, ERROR, KNOWN
from folio_termresults import ROOT, read, sha

FORMAT = "pageferry-print-1"
TABLE = "8b86543a36e2acc788cf492a73155ddb90b8575d98fd14c0aa854a3674ddbf32"
LEDGER = ROOT / "docs/folio/print.json"
GROUPS = {**PREVIOUS, "skyFirst": ("gs", 48), "sky": ("gs", 48), "shelf": ("gt", 48)}
TASKS = ("words", "ordinary")
ALL = (*MODES, "gammaPlain")


def registration(name):
    return "sky" if name == "skyFirst" else name


def paper_interval(gains):
    """Paired article bootstrap within fixed strata. No independent-mark assumption."""
    rng = random.Random(260831)
    draws = []
    for _ in range(5000):
        difference = total = 0
        for group in gains:
            for _ in group:
                change, count = rng.choice(group)
                difference += change
                total += count
        assert total > 0
        draws.append(100 * difference / total)
    draws.sort()
    return round(draws[124], 2), round(draws[4874], 2)


def compare_existing(name, task, key, entry, previous, groups):
    """Prevent a new counter from silently changing a prior reference or default."""
    if name in PREVIOUS:
        before = previous[name][task][key]
        methods = [("trial", "base"), ("trialAll", "baseAll")]
    elif name == "sky":
        before = groups["skyFirst"][task][key]
        methods = [("base", "base"), ("baseAll", "baseAll")]
    else:
        return
    if "kind" not in entry:
        assert entry == before
        return
    for field in ("kind", "flags", "gammaFlags", "gamma", "gammaAll"):
        assert before.get(field) == entry.get(field), (name, task, key, field)
    for old, new in methods:
        for suffix in ("", "Tails", "IntoReply"):
            assert before.get(old+suffix) == entry.get(new+suffix), (name, task, key, new, suffix)


def recount(name, task, rows, *, roster=None):
    prefix, size = GROUPS[name] if roster is None else roster
    group = registration(name)
    assert sorted(rows) == [f"{prefix}{i:02d}" for i in range(1, size + 1)]
    exemptions = EXCEPTIONS.get(group, {})
    stats, pairs, edits, roles, splits = (Counter() for _ in range(5))
    # Subject and version strata are consecutive in the registered rosters.
    width = {"sky": 24, "shelf": 12, "journal": 24}.get(group, size)
    buckets = [[] for _ in range(size // width)]
    for n, (key, row) in enumerate(sorted(rows.items())):
        bucket = buckets[n // width]
        if key in exemptions:
            assert row == {"unavailable": exemptions[key]}
            pairs[exemptions[key]] += 1
            continue
        if row == {"empty": True}:
            assert task == "words"
            pairs["empty"] += 1
            bucket.append((0, 0))
            continue
        verify_row(row, task)
        types = row["kind"]
        both = dict(row, gammaPlain=unflagged(row))
        for mode in ALL:
            origin = mode if mode != "gammaPlain" else "gamma"
            if task == "words" and mode in MODES:
                for pos, what in differences(row, mode):
                    splits[mode, what] += 1
                    print("Readback", key, pos, mode, what, row[mode][pos-1], row["pdfium"][mode][pos-1])
            for i, (kind, grade) in enumerate(zip(types, both[mode], strict=True)):
                if kind in KNOWN:
                    stats[mode, "known", grade] += 1
                stats[mode, row.get("flags", types)[i], grade] += 1
                if grade != "." and i+1 in row.get(origin+"IntoReply", []):
                    roles[mode, kind] += 1
        for suffix in ("", "All"):
            before, after = row["base"+suffix], row["trial"+suffix]
            for i, (a, b) in enumerate(zip(before, after, strict=True)):
                if i+1 in row.get("changed"+suffix, []):
                    edits[suffix or "auto", types[i], a, b] += 1
        count = sum(x in KNOWN for x in types)
        change = row["trial"].count("=") - row["base"].count("=")
        bucket.append((change, count))
        pairs["more" if change > 0 else "fewer" if change < 0 else "same"] += 1
    print(name, task, dict(pairs))
    print("method", *ALL)
    for section in ("known", *("SDRAMK" if task == "words" else "PJUE")):
        def display(mode):
            def total(symbols):
                return sum(stats[mode, section, mark] for mark in symbols)
            if section in ("U", "E"):
                return f"{total('+')}/{total('.')}"
            return f"{total('=')}/{total(ERROR)}/{total('.')}"
        print(section, *(display(m) for m in ALL))
    print("dash only", *(sum(stats[m, "known", mark] for mark in "hH") for m in ALL))
    print("role crossings", dict(roles))
    print("changed placements", dict(edits))
    print("reading differences", dict(splits))
    if name in ("shelf", "skyFirst"):
        print("paired change in percentage points, bootstrap 95%", paper_interval(buckets))
    return stats, pairs, edits, roles, splits


def verify(name, src, base, trial, book):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    from folio_printreader import DIGESTS, READY, methods, readers
    assert fitz.VersionBind == "1.26.5"
    assert book["readers"] == DIGESTS and book["stamps"] == READY
    earlier = name == "skyFirst"
    readers(earlier)
    group = registration(name)
    for n, task in enumerate(TASKS):
        assert sha(src[n] / "ready.json") == READY[group][task]
        plan = read(src[n] / "ready.json")
        table = book["cohorts"][name][task]
        assert plan["task"] == task and set(plan["records"]) == set(table)
        for key, item in sorted(plan["records"].items()):
            row = inspect(src[n], key, item, task, methods(earlier), DIGESTS,
                          base=base[n] if base else None, trial=trial[n] if trial else None)
            assert row == table[key], (name, task, key)
            fitz.TOOLS.store_shrink(85)
            print(name, task, key, item.get("n", 0), flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--verify", choices=GROUPS)
    for opt in ("inputs", "base", "trial"):
        parser.add_argument("--"+opt, type=Path, nargs=2, metavar=("WORDS", "ORDINARY"))
    args = parser.parse_args()
    assert __debug__ and sha(LEDGER) == TABLE
    from folio_reportstudy import REPORT, TABLE as prior
    assert sha(REPORT) == prior
    old = read(REPORT)["cohorts"]
    book = read(LEDGER)
    assert book["format"] == FORMAT and book["plans"] == REGISTRATIONS
    groups = book["cohorts"]
    assert set(groups) == set(GROUPS)
    for key in REGISTRATIONS:
        catalogue(key)
    if args.verify:
        assert args.inputs
        verify(args.verify, args.inputs, args.base, args.trial, book)
    else:
        assert not args.inputs and not args.base and not args.trial
    for name in GROUPS:
        assert set(groups[name]) == set(TASKS)
        for task in TASKS:
            for key, entry in groups[name][task].items():
                compare_existing(name, task, key, entry, old, groups)
            recount(name, task, groups[name][task])


if __name__ == "__main__":
    main()
