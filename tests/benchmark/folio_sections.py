"""Where does the literal reference occur in the revised document?

This is a second, post hoc audit of the journal data. It does not
relabel a match. No recognised heading means "unclassified". A heading
cannot establish what a reader intended.
"""
import argparse
from bisect import bisect_right
from collections import Counter
from pathlib import Path
import re

from folio_leafreader import MATCHERS, READY
from folio_leafstudy import FILE, TABLE, TASKS
from folio_reportaudit import outline, locations
from folio_termresults import ROOT, read, sha

PIN = "fd4e1fd2ea2601f2b9eb31e94372180ec66de7f8003cbadb6c899f7a42c71d7c"
OUTPUT = ROOT / "docs/folio/sections.json"
FORMAT = "pageferry-sections-1"
CODES = {None: "?", "answer": "A", "report": "R", "advice": "T", "-": "."}
FIELDS = ("source", "reference", "trial", "trialAll", "base", "rank")


def encode(entries):
    columns = {key: [] for key in FIELDS}
    for record in entries:
        old, wanted, auto, first, base, ranks = record[:6]
        for name, role in zip(FIELDS[:-1], (old, wanted, auto, first, base), strict=True):
            columns[name].append(CODES[role])
        # 0 = no exact suggestion, . = no target. A rewritten target can
        # have a location but cannot contribute to an exact placement.
        columns["rank"].append("." if wanted == "-" else str(ranks[0] if ranks else 0))
    return {k: "".join(a) for k, a in columns.items()}


def recount(labels, out):
    assert out["format"] == FORMAT and out["tasks"] == READY["fresh"]
    assert set(out["roles"]) == set(TASKS)
    assert out["codes"] == {v: (k or "no heading") for k, v in CODES.items()}
    summary = {}
    for task in TASKS:
        groups, rank, switched, into, selected = Counter(), Counter(), Counter(), Counter(), []
        sheet = out["roles"][task]
        assert set(labels[task]) == set(sheet)
        for key, columns in sorted(sheet.items()):
            row = labels[task][key]
            n = len(row["kind"])
            assert set(columns) == set(FIELDS)
            for field, string in columns.items():
                charset = "[0-9.]" if field == "rank" else "[ART?.]"
                assert re.fullmatch(charset + "+", string) and len(string) == n
            for j, kind in enumerate(row["kind"]):
                src, ref, auto, first, base, place = (columns[k][j] for k in FIELDS)
                known = kind in "PJ"
                assert src != "." and (ref != ".") == (place != ".") == (kind != "U")
                if known:
                    groups[src, ref] += 1
                    rank[place] += 1
                    if place != "1":
                        selected.append((key, j+1, src, ref, first, place))
                if known and ref == "A" and src != ref:
                    into["reference", src] += 1
                for mode, target in (("trial", auto), ("trialAll", first), ("base", base)):
                    assert (row[mode][j] == ".") == (target == ".")
                    if target == ".":
                        continue
                    cross = j+1 in row.get(mode+"IntoReply", [])
                    assert cross == (src == "R" and target == "A")
                    if target != src:
                        switched[mode, src, target] += 1
                    if target == "A" and target != src:
                        into[mode, src] += 1
        print(task, "source / reference", dict(groups))
        print("suggestion with the reference", dict(rank), "exceptions", selected)
        print("section changes", dict(switched))
        print("found in replies", dict(into))
        summary[task] = groups, rank, switched, into
    return summary


def inspect(folder, key, item):
    import fitz
    import grade
    assert fitz.VersionBind == "1.26.5"
    pair = folder / "pairs" / key
    assert sha(pair/"lock.json") == item["lock"]
    lock = read(pair/"lock.json")
    assert lock["personal"] is False and lock["n"] == item["n"]
    assert sha(pair/"truth.json") == lock["gold"]
    assert [sha(pair / name) for name in ("old.pdf", "new.pdf")] == lock["input_sha256"]
    old = locations(pair/"old.pdf", outline(pair/"old.pdf"))
    headers = outline(pair/"new.pdf")
    truth = read(pair/"truth.json")
    placed = []
    for program in ("pffoot29", "pffoot31"):
        dest = folder / "outputs" / program / key
        ticket = read(dest/"run.json")
        assert ticket["ok"] and ticket["input_sha256"] == lock["input_sha256"]
        assert ticket["qa"] == MATCHERS[program]
        assert sha(dest/"positions.json") == ticket["out"]["positions.json"]
        for name in ("raw.pdf", "suggested.pdf"):
            path = dest / name
            assert path.exists() == (name in ticket["out"])
            if path.exists():
                assert sha(path) == ticket["out"][name]
            placed.append(locations(path, headers))
    prior, _, automatic, first = placed
    table = read(folder / "outputs" / "pffoot31" / key / "positions.json")
    by_id = {row["note"]: row for row in table}
    assert len(table) == len(truth) and set(by_id) == set(truth) == set(old)
    rows = []
    with fitz.open(pair/"new.pdf") as doc:
        cache = {}
        for k, t in sorted(truth.items()):
            page, target = t["page"], t.get("after")
            section, ranks = "-", []
            if page is not None and target:
                if page not in cache:
                    cache[page] = grade.lines(doc[page])
                line, char = target[0]
                top = cache[page][line][1][char][1][1]
                index = bisect_right(headers[0], (page, top + 1.5))
                section = headers[1][index-1] if index else None
                for number, candidate in enumerate(by_id[k]["opts"], 1):
                    if grade.proposal("pf", candidate, doc, cache) == (page, target):
                        ranks.append(number)
            rows.append((old[k], section, automatic.get(k, "-"), first.get(k, "-"),
                         prior.get(k, "-"), ranks))
    fitz.TOOLS.store_shrink(85)
    return encode(rows)


def verify(directories, out):
    for task, source in zip(TASKS, directories, strict=True):
        assert sha(source / "ready.json") == READY["fresh"][task]
        plan = read(source / "ready.json")["records"]
        rows = out["roles"][task]
        assert set(plan) == set(rows)
        for key, item in sorted(plan.items()):
            assert inspect(source, key, item) == rows[key], (task, key)
            print(task, key, flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", type=Path, nargs=2, metavar=("WORDS", "ORDINARY"))
    args = cli.parse_args()
    assert __debug__ and sha(FILE) == TABLE and sha(OUTPUT) == PIN
    labels = read(FILE)["cohorts"]["fresh"]
    out = read(OUTPUT)
    recount(labels, out)
    if args.verify:
        verify(args.verify, out)


if __name__ == "__main__":
    main()
