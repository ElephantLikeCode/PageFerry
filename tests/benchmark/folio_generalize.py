"""Final unseen slice of the arXivEdits training list for paired validation.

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
    used = set(ids[:444])
    for part in ("dev", "test"):
        data = json.loads((root / (part + ".json")).read_bytes())
        used.update(x["arxiv_link"].split("/abs/")[-1] for x in data.values())
    sample = ids[444:526]
    assert len(set(ids)) == 526 and len(used) == 669
    assert len(set(sample)) == 82 and used.isdisjoint(sample)
    assert all(re.fullmatch(r"(?:[0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})", x) for x in sample)
    choices = {f"fp{i:02d}": dict(article=x) for i, x in enumerate(sample, 1)}
    files = ("folio_generalize.py", "folio_further.py", "folio_holdout.py", "folio_crossfield.py",
             "folio_supplement.py", "acl_stage.py", "grade.py", "gold.py", "match.mjs")
    receipt = pin(OUT / "plan.json", dict(
        choices=choices, train=sha(raw),
        inputs={name: sha((HERE / name).read_bytes()) for name in files},
        previous="2136ab3179883ed75bde2fb031aa3a7e64de9a9c623c1b24707603a5b4cd5150",
        policy="Compare the frozen reader with the ink baseline and Gamma PDF "
               "on 82 additional public paper pairs. Allow only downloads prior to freeze. "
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
