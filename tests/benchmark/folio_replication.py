"""Last ordinary sample for evaluation after the heading and export study.

Only use the public article IDs. Materialize both revisions locally after
--fetch. No replacement or extra attempts for missing articles.
"""
import json
from pathlib import Path
import re
import sys

from folio_crossfield import fetch_papers
from folio_holdout import HERE, OUT, pin, prepare, sha


def replicate(folder):
    root = folder / "data" / "sentence_alignment"
    raw = (root / "train.json").read_bytes()
    assert sha(raw) == "c06f6a9c802cdecb4730e0ef7a4e1f7fbcdded2595791ea3b44970cf0f1b8fc7"
    rows = json.loads(raw)
    ids = [rows[k]["arxiv_link"].split("/abs/")[-1] for k in sorted(
        rows, key=lambda k: sha(("pageferry-20261227/" + k).encode()))]
    previous = set(ids[:220])
    for name in ("dev", "test"):
        other = json.loads((root / (name + ".json")).read_bytes())
        previous.update(row["arxiv_link"].split("/abs/")[-1] for row in other.values())
    sample = ids[220:268]
    assert len(set(ids)) == 526 and len(previous) == 445
    assert len(sample) == 48 and previous.isdisjoint(sample)
    assert all(re.fullmatch(r"([0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})", k) for k in sample)
    choices = {f"fi{n:02d}": dict(article=k) for n, k in enumerate(sample, 1)}
    files = ("folio_replication.py", "folio_crossfield.py", "folio_holdout.py", "acl_stage.py",
             "gold.py", "grade.py", "folio_supplement.py", "folio_mixed_nul.py")
    receipt = pin(OUT / "plan.json", dict(
        choices=choices, train=sha(raw), inputs={f: sha((HERE / f).read_bytes()) for f in files},
        baseline="6d89d6a8ca2da438a6804484d90513d7cb71121adb9a656d49b9b45e048ac19e",
        reflow="646e6400b698af031bee0730931cf0854091b976b98b8262c91b63c873d04c65",
        export_guard="be5aaa6dccb9e78e9745cd7d969a8b88b261b5d4818c0a00b0d06686f454b85e",
        policy="Freeze the release before inspecting reader results. Compare to prior public reader and Gamma. "
               "Use ordered glyphs on the right page. Report held, exact, other placements, writes to editorial "
               "and unknown marks, operational failures and paired paper changes. No replacement. "
               "Recover NUL-delimited files separately. Preserve failed attempts. Isolate any automatic-only "
               "supplement if forced first choices fail. No change of the automatic metric."))
    print("Selected", len(choices), receipt, flush=True)
    return choices


if __name__ == "__main__":
    selection = replicate(Path(sys.argv[1]))
    if "--fetch" in sys.argv:
        fetch_papers(selection)
    if "--prepare" in sys.argv:
        prepare(selection)
