"""Recount the 0.12.5 review study. Python 3.10+, no network or PDF libraries."""
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
from pathlib import Path

STUDY = Path(__file__).resolve().parents[1] / "docs" / "review-0.12.5"
FIRST = ("gv", "sk", "main", "recovery")
WHOLE = ("gw", "sw")


def recount(rows, full_text):
    counts = Counter()
    papers = set()
    seen = set()
    for row in rows:
        key = row["key"], row["item"]
        if key in seen:
            raise ValueError(f"Repeated item {key}")
        seen.add(key)
        papers.add(row["key"])
        code = row["reference"]
        lane = int(row["group"])
        automatic, reviewed, control = (row[k] for k in ("auto", "on_review", "all_confirmed"))
        known = code in {"P", "J"}
        added = lane in {0, 1}
        if code not in {"P", "J", "U", "E"} or lane not in {-1, 0, 1, 2}:
            raise ValueError(f"Unknown category at {key}")
        if row["choice"] != str(int(added)):
            raise ValueError(f"Unexpected vote at {key}")
        if lane >= 0 and automatic != ".":
            raise ValueError(f"Previously written item offered for review at {key}")
        if (automatic not in ({".", "=", "!"} if known else {".", "+"})
                or reviewed not in ({".", "=", "!"} if known else {".", "+"})):
            raise ValueError(f"Invalid placement status at {key}")
        if (added and reviewed == ".") or (not added and reviewed != automatic):
            raise ValueError(f"Review state does not match vote at {key}")
        if full_text:
            if control:
                raise ValueError("No accept-all experiment for full-text samples")
        else:
            if (lane < 0 and control != automatic) or (lane >= 0 and control != ("=" if known else "+")):
                raise ValueError(f"Accept-all control differs at {key}")
            counts["control_exact"] += control == "="
        counts["total"] += 1
        counts[code] += 1
        counts["known"] += known
        counts["auto_exact"] += automatic == "="
        counts["auto_wrong"] += automatic == "!"
        counts["auto_U"] += code == "U" and automatic == "+"
        counts["offers"] += lane >= 0
        counts["selected"] += added
        counts["after_exact"] += reviewed == "="
        counts["after_wrong"] += reviewed == "!"
        counts["extra"] += added and reviewed == "="
        counts["extra_wrong"] += added and reviewed == "!"
        counts["added_U"] += added and code == "U"
        counts["added_E"] += added and code == "E"
        if lane >= 0:
            counts[f"lane{lane}"] += 1
            counts[f"lane{lane}_{code}"] += 1
            counts["offered_" + code] += 1
    counts["docs"] = len(papers)
    return counts


def check():
    marks = STUDY / "marks.csv"
    summary = STUDY / "summary.json"
    for path, expected in [
        (marks, "846388b04b02805f4b5f89c633a6fdc60cbe60112f8b43d744927f70dfc424b5"),
        (summary, "99cf1bed35c4bfe3ecae94c8a623239dbca4e562856005f50520647604f33422"),
    ]:
        if sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f"Recorded input changed: {path.name}")
    recorded = json.loads(summary.read_bytes())
    by_set = defaultdict(list)
    with marks.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            by_set[row["set"]].append(row)
    if set(recorded) != set(by_set) or set(recorded) != set(FIRST + WHOLE):
        raise ValueError("Missing or unexpected set")
    totals = {}
    for name in FIRST + WHOLE:
        counts = recount(by_set[name], name in WHOLE)
        for field, actual in counts.items():
            # The pre-existing disagreements are counted in auto_wrong.
            column = "auto_wrong" if field == "after_wrong" else field
            if recorded[name].get(column, 0) != actual:
                raise ValueError(f"{name}/{field}: {actual} disagrees with the report")
        totals[name] = counts
    for label, names in (("Ends and conference", FIRST), ("Full text (overlapping)", WHOLE)):
        group = sum((totals[name] for name in names), Counter())
        print(f"{label}: {group['docs']} pairs, {group['total']} marks, {group['known']} known")
        print(f"  Aligned: {group['auto_exact']} automatic, {group['after_exact']} after review"
              f" ({group['after_wrong']} disagreements)")
        print(f"  Selected {group['selected']}/{group['offers']}: {group['extra']} aligned,"
              f" {group['added_U']} unknown, {group['added_E']} edited")
        if names == FIRST:
            print(f"  Accept-all: {group['control_exact']} aligned."
                  f" Deferred {group['offers'] - group['selected']}:"
                  f" {group['control_exact'] - group['after_exact']} aligned,"
                  f" {group['offered_U'] - group['added_U']} unknown,"
                  f" {group['offered_E'] - group['added_E']} edited")


if __name__ == "__main__":
    check()
