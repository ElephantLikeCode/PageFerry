"""Check only the targeted, simulated manual action. No automated claims."""
import sys
import re
from pathlib import Path
import argparse
from collections import Counter

from folio_paired import ROOT, read, sha, grade_copy

CASES = "55fa4b45e5cb8ef3d2635324dda2a4ff2ddff54200640ce26b12f819784f04a8"
SUPPLEMENT = "4907408d63e4dceea2f6aab9b3a8118bae38077b3ef913dd991df3c5587fbdd4"
PRIOR = "5cd8f63e93b11d34237ecd2e0dd2ca070584cf8ddcb95ebffcb91da3c33b9fc5"
CURRENT = "8606b220a853416a69212a76a57e8de0ed9bf842a74f678711f548cf96d44cf8"
FOLDER = ROOT / "docs/folio"


def study_info(digest):
    if digest == SUPPLEMENT:
        return "f[vwx][0-9]{2}", 164
    assert digest == CASES
    return "fy[0-9]{2}[DK][1-9]", 25


def verify(study, output):
    sys.path.insert(0, str(ROOT / "tests"))
    import fitz
    import grade
    from folio_pdfium import readback
    import pypdfium2

    assert __debug__ and fitz.VersionBind == "1.26.5"
    assert str(pypdfium2.PDFIUM_INFO) == "156.0.8076.0"
    digest = sha(study / "windows.json")
    keys, _ = study_info(digest)
    header = read(output / "study.json")
    assert header == {"inputs": digest, "readers": {"paired": PRIOR, "current": CURRENT}}
    rows = {}
    seen = set()
    for key, plan in read(study / "windows.json").items():
        assert re.fullmatch(keys, key)
        if plan["status"] == "no-window":
            rows[key] = None
            continue
        assert plan["status"] == "ok"
        folder = study / "quotes" / key
        result = read(output / (key + ".json"))
        assert [sha(folder / k) for k in ["old.pdf", "new.pdf"]] == plan["inputs"] == result["inputs"]
        assert sha(folder / "truth.json") == plan["gold"]
        assert plan["inputs"][0] not in seen
        seen.add(plan["inputs"][0])
        truth = read(folder / "truth.json")
        assert list(truth) == ["case-0001"]
        row = {"type": plan["other"], "width": plan["size"]}
        with fitz.open(folder / "old.pdf") as old:
            row["source"] = "".join(readback(grade, old, folder / "old.pdf", truth, "before"))
        with fitz.open(folder / "new.pdf") as pdf:
            for version in ("paired", "current"):
                run = result[version]
                hits = run["hits"]
                case = {"count": 1 if hits == 1 else 0}
                output_pdf = output / f"{key}-{version}.pdf"
                alt = ".."
                if hits == 1:
                    case["output"] = run["output"]
                    alt = "".join(readback(grade, pdf, output_pdf, truth, "after"))
                codes, _ = grade_copy(grade, output_pdf, case, truth, pdf, {})
                row[version] = [run["available"], hits, run["mixed"], codes + alt, run["explained"]]
        rows[key] = row
    return {**header, "rows": rows}


def report(table):
    keys, total = study_info(table["inputs"])
    assert table["readers"] == {"paired": PRIOR, "current": CURRENT}
    assert len(table["rows"]) == total
    kept = set()
    counts = Counter()
    for key, row in table["rows"].items():
        assert re.fullmatch(keys, key)
        if row is None:
            counts["no window"] += 1
            continue
        kept.add(key[:4])
        assert row["type"] in "RAM" and re.fullmatch("[=!][=!h]", row["source"])
        assert len(row["width"]) == 2 and all(8 <= n <= 440 for n in row["width"])
        assert row["paired"][2] == 0
        assert row["current"][1] - row["current"][2] == row["paired"][1]
        for tag in ("paired", "current"):
            available, hits, mixed, codes, explained = row[tag]
            assert 0 <= explained <= mixed
            counts[tag, "explained"] += explained
            assert type(available) is bool and 0 <= mixed <= hits <= 40
            assert available or not hits
            assert re.fullmatch("[=!d][=!][=!h]", codes) if hits == 1 else codes == "..."
            counts[tag, hits] += 1
            counts[tag, "raw"] += codes[0] == "="
            counts[tag, "both"] += codes[:2] == "=="
            counts[tag, "unavailable"] += not available
    print(len(kept), "papers", dict(counts))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", nargs=2, type=Path, metavar=("TARGETED", "OUTPUT"))
    options = parser.parse_args()
    for name, expected in (("compounds", CASES), ("compound-check", SUPPLEMENT)):
        data = read(FOLDER / (name + ".json"))
        assert data["inputs"] == expected
        if options.verify:
            if sha(options.verify[0] / "windows.json") != expected:
                continue
            assert verify(*options.verify) == data
        print(name)
        report(data)
    if options.verify:
        study_info(sha(options.verify[0] / "windows.json"))
