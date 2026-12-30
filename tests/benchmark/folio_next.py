"""Next untouched arXivEdits papers for inspecting saved edges and printed words.

Fetching only writes public inputs to PF_LAB. Preserve failures and never
replace a missing edition. Freeze each reader before constructing targets.
"""
import json
from pathlib import Path
import re
import sys

from folio_further import fetch
from folio_holdout import HERE, OUT, pin, prepare, sha


def select(folder):
    root = folder / "data" / "sentence_alignment"
    raw = (root / "train.json").read_bytes()
    assert sha(raw) == "c06f6a9c802cdecb4730e0ef7a4e1f7fbcdded2595791ea3b44970cf0f1b8fc7"
    rows = json.loads(raw)
    order = sorted(rows, key=lambda k: sha(("pageferry-20261227/" + k).encode()))
    ids = [rows[k]["arxiv_link"].split("/abs/")[-1] for k in order]
    used = set(ids[:380])
    for part in ("dev", "test"):
        data = json.loads((root / (part + ".json")).read_bytes())
        used.update(x["arxiv_link"].split("/abs/")[-1] for x in data.values())
    sample = ids[380:444]
    assert len(set(ids)) == 526 and len(used) == 605
    assert len(set(sample)) == 64 and used.isdisjoint(sample)
    assert all(re.fullmatch(r"(?:[0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})", x) for x in sample)
    choices = {f"fm{i:02d}": dict(article=x) for i, x in enumerate(sample, 1)}
    files = ("folio_next.py", "folio_further.py", "folio_holdout.py", "folio_crossfield.py",
             "folio_supplement.py", "acl_stage.py", "grade.py", "gold.py", "match.mjs")
    receipt = pin(OUT / "plan.json", dict(
        choices=choices, train=sha(raw),
        inputs={name: sha((HERE / name).read_bytes()) for name in files},
        previous="ec39486f358c3d1b5a48062447e908ad990f299f491496c15266abe332b0edb1",
        policy="Compare the frozen reader with the 334-pair release and Gamma PDF "
               "on 64 additional public paper pairs. Download only before freezing. "
               "Apply the same Pagewise reference protocol, include every available pair. "
               "Reopen all outputs. Count printed, joined, editorial and unknown separately. "
               "Track gains, losses, changed regions and new automatic decisions. Keep the "
               "typesetting challenge on reused papers out of the new-paper estimates. "
               "Record failures without substitution. Do not tune on this set."))
    print("Selected", len(choices), receipt, flush=True)
    return choices


if __name__ == "__main__":
    selected = select(Path(sys.argv[1]))
    if "--fetch" in sys.argv:
        fetch(selected)
    if "--prepare" in sys.argv:
        from folio_supplement import Pagewise, st
        st.Index = Pagewise
        prepare(selected)
