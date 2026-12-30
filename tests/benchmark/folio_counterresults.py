"""Count exact, incomplete and withheld marks by article. Only --verify opens PDFs.

Two development cohorts and one locked test. Never add the ordinary and
single-word denominators together. Optional --trial-paths lets an independent
rerun leave the official input folders and previous reader outputs untouched.
"""
import argparse
from collections import Counter
from pathlib import Path
import random
import re
import sys

from folio_termresults import ROOT, read, sha, compare

FORMAT = "pageferry-counters-1"
REPORT = ROOT / "docs/folio/counters.json"
MODES = ("base", "trial", "gamma", "baseAll", "trialAll", "gammaAll", "gammaPlain")
GROUPS = {"terms": ("fz", 60), "pilot": ("fl", 72), "test": ("gd", 72)}
TABLE = "b36f3333472df506401d49b003d00769b605ea1d4f635ef1e78352e75a594cb9"


def batch(group, key):
    i = int(key[2:])
    if group == "terms":
        return "acl" if i <= 12 else "v2-v3" if i <= 36 else "v1-v2"
    return "v1-v3" if i <= 24 else "v2-v3" if i <= 48 else "v1-v2"


def with_alerts(src, key, row):
    """Record the original warnings, independent of the annotation positions."""
    gamma = src / "outputs" / "gamma" / key
    rec = read(gamma / "run.json")
    assert rec["ok"] and rec["key"] == key and rec["tool"] == "gamma"
    assert sha(gamma / "flags.json") == rec["out"]["flags.json"]
    flags = read(gamma / "flags.json")
    marks = {b["note"]: b["status"] for b in flags}
    truth = read(src / "pairs" / key / "truth.json")
    assert sorted(marks) == sorted(truth) and len(flags) == len(marks) == len(row["kind"])
    types = {"plain": "P", "rough": "R", "closest": "C", "lost": "L"}
    return dict(row, gammaFlags="".join(types[marks[n]] for n in sorted(truth)))


def unflagged(row):
    # Analytical subset of the first PDF, never a third export.
    assert re.fullmatch("[PRCL]+", row["gammaFlags"])
    return "".join(v if f == "P" else "." for v, f in zip(row["gamma"], row["gammaFlags"], strict=True))


def verify(group, paths, overrides):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    from folio_counterreader import METHODS, DIGESTS, LOCKS, readers
    assert fitz.VersionBind == "1.26.5"
    readers()
    result = {}
    for i, task in enumerate(("words", "ordinary")):
        src = paths[i]
        assert sha(src / "ready.json") == LOCKS[group][task]
        plan = read(src / "ready.json")
        assert plan["task"] == task
        dest = result[task] = {}
        for key, item in plan["records"].items():
            if item["status"] == "empty":
                assert task == "words" and not item.get("n")
                dest[key] = {"empty": True}
                continue
            dest[key] = compare(src, key, item, DIGESTS, task, labels=METHODS,
                                trial=overrides[i] if overrides else None)
            dest[key] = with_alerts(src, key, dest[key])
            print(group, task, key, item["n"], flush=True)
    return result


def interval(articles):
    """Resample whole articles within each version stratum. Empty ones stay eligible."""
    groups = [articles[s] for s in sorted(articles)]
    assert len(groups) == 3 and all(len(g) == 24 for g in groups)
    rng = random.Random(124036)
    draws = []
    for _ in range(5000):
        gain = size = 0
        for group in groups:
            for _ in group:
                a, b = rng.choice(group)
                gain += a
                size += b
        assert size > 0
        draws.append(100 * gain / size)
    draws.sort()
    return round(draws[124], 2), round(draws[4874], 2)


def recount(group, task, data):
    prefix, n = GROUPS[group]
    assert sorted(data) == [f"{prefix}{i:02}" for i in range(1, n + 1)]
    tally, delta, changed = Counter(), Counter(), Counter()
    articles = {}
    for key, row in sorted(data.items()):
        section = batch(group, key)
        block = articles.setdefault(section, [])
        if row == {"empty": True}:
            assert task == "words"
            block.append((0, 0))
            delta["no sample"] += 1
            continue
        row = dict(row, gammaPlain=unflagged(row))
        kind = row["kind"]
        assert re.fullmatch("[PJ]+" if task == "words" else "[PJUE]+", kind)
        flags = row["flags"] if task == "words" else kind
        if task == "words":
            assert re.fullmatch("[SDRKAM]+", flags)
        assert len(kind) == len(flags) and all(len(row[m]) == len(kind) for m in MODES)
        for m in MODES:
            for i in row.get(m+"Tails", []):
                assert m in ("baseAll", "trialAll") and 1 <= i <= len(kind)
                assert kind[i-1] == "U" and row[m][i-1] == "+"
        for suffix in ("", "All"):
            positions = row.get("changed"+suffix, [])
            assert positions == sorted(set(positions))
            assert all(1 <= x <= len(kind) for x in positions)
            for i, (v, w) in enumerate(zip(row["base"+suffix], row["trial"+suffix]), 1):
                if i in positions:
                    assert v != "." or w != "."
                    changed[suffix or "auto", flags[i-1], v, w] += 1
                else:
                    assert v == w
        for i, (tag, flag) in enumerate(zip(kind, flags)):
            for mode in MODES:
                val = row[mode][i]
                assert val in ("=.~!hH" if tag in "PJ" else "+.")
                tally[flag, mode, val] += 1
                if tag in "PJ":
                    tally[section, mode, val] += 1
                    tally["known", mode, val] += 1
        diff = row["trial"].count("=") - row["base"].count("=")
        block.append((diff, sum(tag in "PJ" for tag in kind)))
        delta["gain" if diff > 0 else "loss" if diff < 0 else "same"] += 1
    print(group, task, dict(delta), "changed placements", dict(changed))
    print("scope", *MODES)
    print("exact/errors/held or written/held for editorial and unknown")
    for g in ["known", *sorted(articles), *("SDRKAM" if task == "words" else "PJUE")]:
        def count(method):
            def total(marks):
                return sum(tally[g, method, v] for v in marks)
            if g in ("E", "U"):
                return f"{total('+')}/{total('.')}"
            return f"{total('=')}/{total('~!hH')}/{total('.')}"
        print(g, *(count(m) for m in MODES))
    print("terminal dash only", *(sum(tally["known", m, c] for c in "hH") for m in MODES))
    if group == "test":
        print("paired change in percentage points, bootstrap 95%", interval(articles))
    return tally, changed, delta


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", choices=GROUPS)
    p.add_argument("--inputs", type=Path, nargs=2, metavar=("WORDS", "ORDINARY"))
    p.add_argument("--trial-paths", type=Path, nargs=2, metavar=("WORD_EXPORTS", "ORDINARY_EXPORTS"))
    a = p.parse_args()
    assert __debug__ and sha(REPORT) == TABLE
    study = read(REPORT)
    assert study["format"] == FORMAT and set(study["cohorts"]) == set(GROUPS)
    if a.verify:
        assert a.inputs
        assert verify(a.verify, a.inputs, a.trial_paths) == study["cohorts"][a.verify]
    else:
        assert not a.inputs and not a.trial_paths
    for group in GROUPS:
        for task in ("words", "ordinary"):
            recount(group, task, study["cohorts"][group][task])
