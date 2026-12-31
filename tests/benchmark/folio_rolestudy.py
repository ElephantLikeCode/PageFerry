"""Recount a locked attribution challenge without a browser or PDFs.

Only literal survivors in the original printed role score '='. A passage
in the other role counts separately, including when it is the only copy.
The outcome of an opt-in or confirm-everything run is never a human score.
"""

from collections import Counter
from pathlib import Path
import argparse
import hashlib
import json


ROOT = Path(__file__).resolve().parents[2] / "docs" / "folio"
PLAN = "2d4f087b55753a6ece9cd459451d90326e3b1e225ddfc6a1db90fc80bfc59c64"
DATA = "cdf2794bc0ae5149a0f41e840ead845594be994c46c0e21b50d702dbb0cd73ec"
READER = "33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe"
ENGINE = "24caf5b7e903950a34ad94a075a654efb808643299e2991c0d654c966c63c1c3"
FRESH = "d5675916e5d0044924af6e9e77d749a701f163c3f8455af33c81359a33609b22"
PREVIOUS = "365e82d857bcf85b91d9cbd90ea7d0038ceefb234aaa29f8a3da4be66ace6d0c"
PRIMARY = ("R-Q", "Q-R")
DOUBLE = ("R-QR", "Q-QR")
SINGLE = ("R-R", "Q-Q")
ALL = PRIMARY + DOUBLE + SINGLE


def read(path, digest):
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest, path
    return json.loads(data)


def rows(records, prefix, flag):
    assert sorted(records) == [f"{prefix}{i:02d}" for i in range(1, 73)]
    for key, record in sorted(records.items()):
        if "status" in record:
            assert set(record) == {"status"}
            assert record["status"] in ("empty", "no-headings", "missing")
            continue
        assert set(record) == {"classes", "auto", "all", flag}
        classes = record["classes"]
        assert set(classes) <= set(ALL) and max(Counter(classes).values()) <= 2
        n = len(classes)
        codes = record[flag]
        assert len(codes) == n
        assert set(codes) <= set(".HPCTQ" if flag == "index" else "PALC")
        for mode in ("auto", "all"):
            task = record[mode]
            assert set(task) == {"notes", "raw", "pdfium", "uncertain"}
            assert 0 <= task["uncertain"] <= 2 * n
            for name, alphabet in (("raw", ".=X!+"), ("notes", ".=!"), ("pdfium", ".=X!+?")):
                assert len(task[name]) == n and set(task[name]) <= set(alphabet)
        for i, role in enumerate(classes):
            for mode in ("auto", "all"):
                task = record[mode]
                coarse = task["raw"][i]
                second = task["pdfium"][i]
                assert (coarse == ".") == (task["notes"][i] == ".") == (second == ".")
                if role in PRIMARY:
                    assert "=" not in (coarse, second)
                if role in SINGLE:
                    assert "X" not in (coarse, second)
            yield (key, i + 1), role, codes[i], {
                name: tuple(record[mode][name][i] for mode in ("auto", "all"))
                for name in ("raw", "pdfium", "notes")
            }


def show(data, groups, gamma=False):
    subset = [row for row in data if row[1] in groups]
    line = []
    for i in (0, 1):
        stats = Counter(v["raw"][i] for _, _, _, v in subset)
        line.append("/".join(str(stats[x]) for x in "=X!+."))
    papers = len({k[0] for k, _, _, _ in subset})
    cue = Counter(c for _, _, c, _ in subset)
    if not gamma:
        held = Counter("written" if v["raw"][0] != "." else "cue" if c != "." else "no cue"
                       for _, _, c, v in subset)
        print("+".join(groups), len(subset), papers, *line, dict(cue), dict(held))
    else:
        print("+".join(groups), len(subset), papers, *line, dict(cue))


def report(table, prefix, gamma=False):
    data = list(rows(table, prefix, "flags" if gamma else "index"))
    skipped = [(k, v["status"]) for k, v in table.items() if "status" in v]
    print(len(data), "highlights", 72 - len(skipped), "papers with tasks", "excluded", skipped)
    print("Task N papers automatic and all, both =/X/!/+/. | UI or Gamma labels")
    for groups in ([k] for k in ALL):
        show(data, groups, gamma)
    for groups in (PRIMARY, DOUBLE, SINGLE, DOUBLE + SINGLE, ALL):
        show(data, groups, gamma)
    for i, mode in enumerate(("auto", "all")):
        total = sum(r[mode]["uncertain"] for r in table.values() if "status" not in r)
        diff = [key for key, _, _, v in data if v["raw"][i] != v["pdfium"][i]]
        lost = Counter(v["notes"][i] for _, _, _, v in data)
        print(mode, "note IDs", dict(lost), "differing PDFium flags", diff, "uncertain slots", total)
    return [(key, role) for key, role, _, _ in data], skipped


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", type=Path, help="check against regenerated local result files")
    args = cli.parse_args()
    assert __debug__
    plan = read(ROOT / "voices-plan.json", PLAN)
    assert plan["app"] == READER and plan["matcher"] == ENGINE
    assert plan["comparator"] == "Gamma PDF 0.5.7"
    assert len({r["article"] for r in plan["choices"].values()}) == 72
    versions = Counter("".join(sorted(x["blobs"])) for x in plan["choices"].values())
    assert versions == {"12": 24, "13": 24, "23": 24}
    data = read(ROOT / "voices.json", DATA)
    assert set(data) == {"format", "plan", "inputs", "pilotInputs", "pilot", "pf", "gamma"}
    assert data["format"] == "pageferry-voices-1" and data["plan"] == PLAN
    assert data["inputs"] == FRESH and data["pilotInputs"] == PREVIOUS
    assert sorted(plan["choices"]) == sorted(data["pf"])
    print("Already seen, not part of the fresh comparison")
    report(data["pilot"], "gu")
    print("Fresh / PageFerry")
    pf = report(data["pf"], "hr")
    print("Fresh / Gamma")
    other = report(data["gamma"], "hr", True)
    assert pf == other
    if args.verify:
        ready = read(args.verify / "ready.json", FRESH)
        assert ready["plan"] == PLAN
        for mode in ("pf", "gamma"):
            result = args.verify / ("result-" + mode + ".json")
            assert json.loads(result.read_bytes()) == data[mode]
        print("Both local re-readings match the published records")


if __name__ == "__main__":
    main()
