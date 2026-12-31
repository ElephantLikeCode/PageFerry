"""Check the source-section trial, separate from all earlier results.

Uses only anonymous outcomes and the standard library. An exact result
means same role and same covered glyphs. Neither skipped papers nor
withheld notes count as exact. A grouped decision is opt-in.
"""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

import folio_rolestudy as first


PLAN = "4c7d0112199e1e7c16c2b39e2be68d60b6ef839d94f374bc23a4eeeb4e28ff87"
DATA = "170fab89bf5e4c5c9d283d9798b50efdc31d9d165d93f05f80b8bc7cc5546b2f"
FROZEN = "d5ce74b96aaa28bafdae1c83e2b0fdbfbe2f0fe5497f99571bb975938dcfe94d"
INPUTS = "3721f75a2678a9ad2c3de295eb2c0db9ca041813967017e926210b8a54cec4b9"
READER = "864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb"
REMAIN = first.DOUBLE + first.SINGLE
GROUPS = (first.PRIMARY, first.DOUBLE, first.SINGLE, REMAIN, first.ALL)
BASE = {"classes", "index", "auto"}


def checked(table, prefix, mode):
    """Validate opt-in changes and normalize the two observed outputs."""
    pairs = {}
    for key, row in table.items():
        if "status" in row:
            pairs[key] = row
            continue
        if mode == "group":
            assert set(row) == BASE | {"eligible", "clicks", "group"}
            mask = row["eligible"]
            n = len(row["classes"])
            assert len(mask) == n and set(mask) <= set(".gr")
            # The sampler has six strata capped at two, so at most one
            # 12-item panel per article. Opening the overview counts.
            expected = 4 if "g" in mask else 2 if "r" in mask else 1
            assert row["clicks"] == expected
            for i, cue in enumerate(mask):
                a, b = row["auto"], row["group"]
                if cue == "g":
                    assert a["raw"][i] == "." and b["raw"][i] not in ".+"
                else:
                    for field in ("raw", "notes", "pdfium"):
                        assert a[field][i] == b[field][i]
            pairs[key] = {k: row[k] for k in BASE}
            pairs[key]["all"] = row["group"]
        elif mode == "previous":
            # There is no simulated accept-all run for this reader.
            assert set(row) == BASE
            pairs[key] = dict(row, all=row["auto"])
        else:
            pairs[key] = row
    label = "flags" if mode == "gamma" else "index"
    data = list(first.rows(pairs, prefix, label))
    return data, {k: v["status"] for k, v in pairs.items() if "status" in v}


def outcomes(rows, groups, col):
    return {k: rec["raw"][col] for k, role, _, rec in rows if role in groups}


def report(name, rows, col):
    values = []
    for groups in GROUPS:
        outcomes_here = outcomes(rows, groups, col)
        counts = Counter(outcomes_here.values())
        values.append("/".join(str(counts[key]) for key in "=X!+."))
    differing = [key for key, _, _, rec in rows if rec["raw"][col] != rec["pdfium"][col]]
    altered = [key for key, _, _, rec in rows if rec["notes"][col] == "!"]
    print(name, *values, "PDFium differences", differing, "changed note IDs", altered)


def paired(title, rows, other, col):
    for groups in (first.PRIMARY, REMAIN):
        a, b = outcomes(rows, groups, 1), outcomes(other, groups, col)
        assert a.keys() == b.keys()
        counts = Counter((a[k], b[k]) for k in a)
        delta = Counter()
        for k in a:
            delta[k[0]] += int(a[k] == "=") - int(b[k] == "=")
        signs = Counter("+" if d > 0 else "-" if d < 0 else "0" for d in delta.values())
        print(title, "/".join(groups), "outcome pairs", dict(counts), "papers (+, -, 0)", dict(signs))


def section(prefix, table, earlier, comparator=None):
    rows, skip = checked(table, prefix, "group")
    older, missing = checked(earlier, prefix, "previous" if prefix == "jc" else "earlier")
    labels = [(k, r) for k, r, _, _ in rows]
    assert labels == [(k, r) for k, r, _, _ in older] and skip == missing
    print(prefix, len(rows), "marks in", len(table) - len(skip), "papers. Not scored", skip)
    print("Counts =/X/!/+/. for opposite only, both, original only, surviving, total")
    report("Previous auto", older, 0)
    report("Current auto", rows, 0)
    report("Current group", rows, 1)
    paired("Group vs default", rows, rows, 0)
    reversals = [(k, a["raw"][0], b["raw"][0]) for (k, _, _, a), (_, _, _, b)
                 in zip(older, rows) if a["raw"][0] != b["raw"][0]]
    print("Changed default", reversals)
    if comparator is not None:
        other, skipped = checked(comparator, prefix, "gamma")
        assert labels == [(k, r) for k, r, _, _ in other] and skip == skipped
        report("Gamma auto", other, 0)
        report("Gamma accept", other, 1)
        paired("Group vs Gamma auto", rows, other, 0)
    actions = Counter((r["clicks"], r["eligible"].count("g"))
                      for r in table.values() if "eligible" in r)
    print("Papers by (clicks, marks approved)", dict(sorted(actions.items())))
    for groups in (first.PRIMARY, REMAIN):
        subset = [(k, i, c, v) for (k, i), role, c, v in rows if role in groups]
        marks = Counter((v["raw"][0], table[k]["eligible"][i-1], v["raw"][1])
                        for k, i, _, v in subset)
        print(len(subset), "marks", len({k for k, _, _, _ in subset}), "papers",
              dict(marks), "origin cues", dict(Counter(c for _, _, c, _ in subset)))


def verify(directory, data):
    ready = first.read(directory / "ready.json", INPUTS)
    assert ready["plan"] == PLAN
    for name, key in [("chapters", "jc"), ("voices", "previous"), ("gamma", "gamma")]:
        result = json.loads((directory / f"result-{name}.json").read_bytes())
        assert result == data[key]
        for paper, rec in result.items():
            slot = ready["records"][paper]
            if "status" in rec:
                assert slot["status"] == rec["status"]
            else:
                assert slot["status"] == "ok" and slot["n"] == len(rec["classes"])
    print("All three local re-readings match the public records.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", type=Path, help="compare to a complete local trial directory")
    args = cli.parse_args()
    assert __debug__
    plan = first.read(first.ROOT / "chapter-plan.json", PLAN)
    former = first.read(first.ROOT / "voices-plan.json", first.PLAN)
    prior = first.read(first.ROOT / "voices.json", first.DATA)
    data = first.read(first.ROOT / "chapters.json", DATA)
    assert set(data) == {"format", "frozen", "inputs", "gu", "hr", "jc", "previous", "gamma"}
    assert data["format"] == "pageferry-grouped-1"
    assert data["inputs"] == {"gu": first.PREVIOUS, "hr": first.FRESH, "jc": INPUTS}
    fixed = data["frozen"]
    raw = (json.dumps(fixed, sort_keys=True, indent=2) + "\n").encode()
    assert hashlib.sha256(raw).hexdigest() == FROZEN
    assert fixed["registration"] == PLAN and fixed["reader"] == READER
    assert fixed["previous"] == plan["previous"] == first.READER
    assert plan["format"] == "pageferry-chapters-1"
    assert plan["choices"].keys() == data["jc"].keys()
    new = list(plan["choices"].values())
    previous = list(former["choices"].values())
    assert len({r["article"] for r in new + previous}) == 144
    assert len({p[0] for r in new + previous for p in r["blobs"].values()}) == 288
    assert Counter("".join(sorted(x["blobs"])) for x in new) == {"12": 48, "13": 12, "23": 12}
    assert plan["scripts"] == former["scripts"] and plan["layout"] == former["layout"]
    print("Previously examined sets")
    section("gu", data["gu"], prior["pilot"])
    section("hr", data["hr"], prior["pf"], prior["gamma"])
    print("Disjoint set")
    section("jc", data["jc"], data["previous"], data["gamma"])
    if args.verify:
        verify(args.verify, data)


if __name__ == "__main__":
    main()
