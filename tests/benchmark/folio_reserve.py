"""Independent confirmation. Reserve the next forty arXivEdits pairs.

This is a second, ordinary sample, not a collection of known word breaks.
Run only the previously specified tests. No refilling or replacement.
"""
import json
from pathlib import Path
import re
import sys

from folio_crossfield import fetch_papers
from folio_holdout import HERE, OUT, pin, prepare, sha


def reserve(folder):
    root = folder / "data" / "sentence_alignment"
    raw = (root / "train.json").read_bytes()
    assert sha(raw) == "c06f6a9c802cdecb4730e0ef7a4e1f7fbcdded2595791ea3b44970cf0f1b8fc7"
    rows = json.loads(raw)
    ids = [rows[k]["arxiv_link"].split("/abs/")[-1] for k in sorted(
        rows, key=lambda k: sha(("pageferry-20261227/" + k).encode()))]
    previous = set(ids[:180])
    for name in ("dev", "test"):
        other = json.loads((root / (name + ".json")).read_bytes())
        previous.update(row["arxiv_link"].split("/abs/")[-1] for row in other.values())
    assert len(set(ids)) == 526 and len(previous) == 405
    sample = ids[180:220]
    assert len(sample) == 40 and previous.isdisjoint(sample)
    assert all(re.fullmatch(r"([0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})", k) for k in sample)
    choices = {f"fh{n:02d}": dict(article=k) for n, k in enumerate(sample, 1)}
    files = ("folio_reserve.py", "folio_crossfield.py", "folio_holdout.py", "acl_stage.py",
             "gold.py", "grade.py", "folio_supplement.py")
    receipt = pin(OUT / "plan.json", dict(
        choices=choices, train=sha(raw), inputs={f: sha((HERE / f).read_bytes()) for f in files},
        baseline="6d89d6a8ca2da438a6804484d90513d7cb71121adb9a656d49b9b45e048ac19e",
        first_candidate="cb84cced972cb972095278af3209ba6a175eb5f9833c5918772df92cc8e9ba20",
        policy="Confirm on all available papers after freezing the reader. No opportunistic retries or tuning. "
               "Separate NUL supplement. Count exact ordered glyphs from automatic PDF, holds, deviations, "
               "edits, unknown and service failures separately. Also give per-paper gains and losses."))
    print("Reserved", len(sample), receipt, flush=True)
    return choices


if __name__ == "__main__":
    selection = reserve(Path(sys.argv[1]))
    if "--fetch" in sys.argv:
        fetch_papers(selection)
    if "--prepare" in sys.argv:
        prepare(selection)
