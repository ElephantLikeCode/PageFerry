"""Independent counts for review sections and line breaks.

Default operation is offline and uses only Python. --verify additionally
requires the two task folders, their original input locks and all exports.
"""
import argparse
from collections import Counter
from pathlib import Path
import re
import sys

from folio_counterresults import interval, unflagged, with_alerts
from folio_termresults import ROOT, read, sha, compare

REPORT = ROOT / "docs/folio/reports.json"
FORMAT = "pageferry-reports-1"
TABLE = "905addce2ab7311cff11ac7f20432951274671c5cd854797c5031f5b9a240561"
COHORTS = {"terms": ("fz", 60), "pilot": ("fl", 72), "test": ("gd", 72),
           "meetings": ("gx", 20), "journal": ("gl", 72)}
MODES = ("base", "trial", "gamma", "baseAll", "trialAll", "gammaAll")
KNOWN = "PJ"
ERROR = "~!hH"


def inspect_case(folder, key, item, task, *, base=None, trial=None):
    from folio_reportreader import DIGESTS, METHODS
    from folio_reportaudit import observe, check_first_choices
    if item["status"] == "empty":
        assert task == "words" and not item.get("n")
        return {"empty": True}
    assert item["status"] == "ok"
    row = compare(folder, key, item, DIGESTS, task, labels=METHODS, trial=trial, base=base)
    row = with_alerts(folder, key, row)
    pair = folder / "pairs" / key
    files = {m: folder / "outputs" / tool / key for m, tool in METHODS.items()}
    if base:
        files["base"] = base / key
    if trial:
        files["trial"] = trial / key
    observe(pair, files, row)
    if task == "words":
        check_first_choices(pair, files, row)
    return row


def verify(group, paths, baseline, revised):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    from folio_reportreader import READY, readers
    assert fitz.VersionBind == "1.26.5"
    readers()
    results = {}
    for i, task in enumerate(("words", "ordinary")):
        src = paths[i]
        assert sha(src / "ready.json") == READY[group][task]
        plan = read(src / "ready.json")
        assert plan["task"] == task
        rows = results[task] = {}
        for key, item in sorted(plan["records"].items()):
            rows[key] = inspect_case(src, key, item, task,
                                     base=baseline[i] if baseline else None,
                                     trial=revised[i] if revised else None)
            print(group, task, key, item.get("n", 0), flush=True)
            fitz.TOOLS.store_shrink(90)
    return results


def checks(row, task):
    kind = row["kind"]
    assert re.fullmatch("[PJ]+" if task == "words" else "[PJUE]+", kind)
    n = len(kind)
    if task == "words":
        assert len(row["flags"]) == n and re.fullmatch("[SDRKAM]+", row["flags"])
    assert len(row["gammaFlags"]) == n
    for m in MODES:
        assert len(row[m]) == n
        for i, code in enumerate(row[m]):
            assert code in ("=." + ERROR if kind[i] in KNOWN else ".+")
        for field in (m+"IntoReply", m+"Tails"):
            indices = row.get(field, [])
            assert indices == sorted(set(indices))
            for i in indices:
                assert 1 <= i <= n and row[m][i-1] != "."
                if field.endswith("Tails"):
                    assert m in ("baseAll", "trialAll") and kind[i-1] == "U"
    for field in ("changed", "changedAll", "review"):
        indices = row.get(field, [])
        assert indices == sorted(set(indices)) and all(1 <= j <= n for j in indices)
    for i in row.get("review", []):
        assert row["trial"][i-1] == "."
    for suffix in ("", "All"):
        diff = set(row.get("changed"+suffix, []))
        for i, (x, y) in enumerate(zip(row["base"+suffix], row["trial"+suffix]), 1):
            assert (x != "." or y != ".") if i in diff else x == y


def recount(group, task, rows):
    prefix, n = COHORTS[group]
    assert sorted(rows) == [f"{prefix}{i:02}" for i in range(1, n+1)]
    modes = (*MODES, "gammaPlain")
    score, articles, edits, signals = Counter(), Counter(), Counter(), Counter()
    blocks = {i: [] for i in range(3)}
    for index, (key, record) in enumerate(sorted(rows.items())):
        block = blocks[index // 24]
        if record == {"empty": True}:
            assert task == "words"
            articles["empty"] += 1
            block.append((0, 0))
            continue
        checks(record, task)
        row = dict(record, gammaPlain=unflagged(record))
        kind = row["kind"]
        flags = row.get("flags", kind)
        for i, tag in enumerate(kind):
            for mode in modes:
                code = row[mode][i]
                score[flags[i], mode, code] += 1
                if tag in KNOWN:
                    score["known", mode, code] += 1
                    if code in "hH":
                        score["dash", mode, code] += 1
                witness = "gamma" if mode == "gammaPlain" else mode
                if code != "." and i+1 in row.get(witness+"IntoReply", []):
                    signals[mode, "into", tag] += 1
                    if mode == "base":
                        state = "review" if i+1 in row.get("review", []) else "other"
                        signals[mode, state, row["trial"][i]] += 1
            if i+1 in row.get("review", []):
                signals["review", tag, row["base"][i]] += 1
            for suffix in ("", "All"):
                if i+1 in row.get("changed"+suffix, []):
                    a, b = row["base"+suffix][i], row["trial"+suffix][i]
                    edits[suffix or "auto", flags[i], a, b] += 1
        gain = row["trial"].count("=") - row["base"].count("=")
        block.append((gain, sum(tag in KNOWN for tag in kind)))
        articles["gain" if gain > 0 else "loss" if gain < 0 else "same"] += 1
    print(group, task, dict(articles))
    print("scope", *modes)
    for scope in ["known", *("SDRKAM" if task == "words" else "PJUE")]:
        def counts(method):
            def total(symbols):
                return sum(score[scope, method, s] for s in symbols)
            if scope in ("U", "E"):
                return f"{total('+')}/{total('.')}"
            return f"{total('=')}/{total(ERROR)}/{total('.')}"
        print(scope, *(counts(m) for m in modes))
    print("end dash only", *(sum(score["dash", m, code] for code in "hH") for m in modes))
    print("changes", dict(edits))
    print("physical signals", dict(signals))
    if group == "journal":
        print("paired exact percentage point change, bootstrap 95%", interval(blocks))
    return score, articles, edits, signals


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", choices=COHORTS)
    for option in ("inputs", "base", "trial"):
        parser.add_argument("--"+option, type=Path, nargs=2, metavar=("WORDS", "ORDINARY"))
    args = parser.parse_args()
    assert __debug__ and sha(REPORT) == TABLE
    study = read(REPORT)
    groups = study["cohorts"]
    assert study["format"] == FORMAT and set(groups) == set(COHORTS)
    if args.verify:
        from folio_reportreader import DIGESTS, READY
        assert args.inputs and study["readers"] == DIGESTS and study["stamps"] == READY
        assert verify(args.verify, args.inputs, args.base, args.trial) == groups[args.verify]
    else:
        assert not args.inputs and not args.base and not args.trial
    for group in COHORTS:
        assert sorted(groups[group]) == ["ordinary", "words"]
        for task in ("words", "ordinary"):
            recount(group, task, groups[group][task])


if __name__ == "__main__":
    main()
