"""Compare both word hints with the corresponding physical glyphs.

Run locally only. The optional --tips browser output contains real words.
This tests aligned substrings; it cannot establish a dictionary spelling,
the meaning of a name or whether the original comment still applies.
"""
import argparse
from collections import Counter
from pathlib import Path
import re
import sys
import unicodedata

import fitz
from folio_windowread import CASES, SUPPLEMENT, FOLDER, ROOT, read, sha

sys.path.insert(0, str(ROOT / "tests"))
import grade


def evidence(folder, version, truth):
    page, side = ("source", "before") if version == "old" else ("page", "after")
    with fitz.open(folder / (version + ".pdf")) as book:
        lines = grade.lines(book[truth[page]])
        slots = truth[side]
        text = ""
        gaps = {}
        for index, (i, off) in enumerate(slots):
            raw = unicodedata.normalize("NFKC", lines[i][1][off][0])
            if raw not in "-‐":
                text += raw
                continue
            if len(text) in gaps:
                gaps[len(text)] = ("duplicate", False)
                continue
            at_end = (off == len(lines[i][1])-1 and index+1 < len(slots)
                      and slots[index+1][0] != i)
            gaps[len(text)] = (raw, at_end)
        return text, gaps


def compare(folder, row, pair):
    truth = read(folder / "truth.json")["case-0001"]
    text, u = evidence(folder, "old", truth)
    other, v = evidence(folder, "new", truth)
    assert text == other
    tips = row["tips"]
    assert len(tips) == pair["current"][4]
    if not tips:
        return "no hint"
    assert len(tips) == 1
    kept, joined = re.fullmatch(r"保留 ([a-z]+[-‐][a-z]+)　拼回 ([a-z]+)", tips[0]).groups()
    sign = re.search("[-‐]", kept)
    flat = kept[:sign.start()] + kept[sign.end():]
    # Same sign at the same letter position, a break on one side only.
    agrees = any(i in u and i in v and u[i][0] == v[i][0] == sign[0] and u[i][1] != v[i][1]
                 for item in re.finditer(flat, text) for i in [item.start()+sign.start()])
    # At a different position, a physical line end opposite no sign.
    changes = any(k not in other and printed[k][1] and hit.start()+2 <= k <= hit.end()-2
                  for hit in re.finditer(joined, text) for printed, other in [(u, v), (v, u)]
                  for k in printed)
    return "aligned" if agrees and changes else "disagreement"


def check(study, results):
    digest = sha(study / "windows.json")
    assert __debug__ and fitz.VersionBind == "1.26.5"
    assert digest in (CASES, SUPPLEMENT)
    table = read(FOLDER / ("compounds.json" if digest == CASES else "compound-check.json"))
    assert digest == table["inputs"]
    assert read(results / "study.json") == {"inputs": digest, "readers": table["readers"]}
    counts = Counter()
    for key, plan in read(study / "windows.json").items():
        pair = table["rows"][key]
        if plan["status"] == "no-window":
            assert pair is None
            continue
        folder = study / "quotes" / key
        assert sha(folder / "truth.json") == plan["gold"]
        result = read(results / (key + ".json"))
        assert [sha(folder / name) for name in ("old.pdf", "new.pdf")] == plan["inputs"] == result["inputs"]
        row = result["current"]
        assert [row["available"], row["hits"], row["mixed"]] == pair["current"][:3]
        counts[compare(folder, row, pair)] += 1
    print(dict(counts))
    assert not counts["disagreement"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("results", type=Path)
    options = parser.parse_args()
    check(options.study, options.results)
