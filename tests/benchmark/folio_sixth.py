"""All remaining pairs from the eight public volumes in the fifth study.

Choose a fresh PF_LAB. No network unless --fetch is present. Keep failed
downloads and reference preparation failures; never replenish the sample.
"""
import json
import re
import sys

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


def roster():
    catalog = json.loads((HERE / "folio-volumes.json").read_bytes())
    assert catalog["commit"] == "e338cafdb85b80593a280a03b1a7ad5ba6a8764d"
    left, excluded = {}, set()
    for entry in catalog["collections"]:
        issue = entry["id"] + "-" + entry["volume"]
        assert re.fullmatch(r"202[45]\.[a-z]+-[a-z]+", issue)
        rows = sorted(entry["rows"], key=lambda r: sha(f"folio-05/{issue}.{r[0]}".encode()))
        for i, (number, crc1, crc2) in enumerate(rows):
            article = f"{issue}.{number}"
            assert isinstance(number, int) and number > 0
            assert crc1 != crc2 and re.fullmatch("[0-9a-f]{16}", crc1 + crc2)
            if i < 4:
                excluded.add(article)
            else:
                left[f"fe{len(left) + 1:02d}"] = dict(article=article, checks=[crc1, crc2])
    new = {v["article"] for v in left.values()}
    assert len(excluded) == 32 and len(new) == len(left) == 46 and not new & excluded
    names = ("folio-volumes.json", "folio_volumes.py", "folio_sixth.py",
             "folio_holdout.py", "acl_stage.py", "gold.py", "grade.py", "folio_supplement.py")
    key = pin(OUT / "plan.json", {
        "choices": left, "inputs": {k: sha((HERE / k).read_bytes()) for k in names},
        "baseline": "e39f5d1d36869c204afdfe12e86ad1bce0ee9d3f",
        "qa": "6d89d6a8ca2da438a6804484d90513d7cb71121adb9a656d49b9b45e048ac19e",
        "policy": "Unseen revisions. No replacement. Separate NUL recovery. "
                  "Compare automatic exported glyphs in order at exact target. "
                  "Report printed and joined, off-target, withheld, edits, unknown and failures separately. "
                  "Do not count suggestions as automatic. Report individual paper wins and losses."
    })
    print("Selected", len(left), "pairs", key, flush=True)
    return left


if __name__ == "__main__":
    choices = roster()
    if "--fetch" in sys.argv:
        fetch(choices)
    if "--prepare" in sys.argv:
        prepare(choices)
