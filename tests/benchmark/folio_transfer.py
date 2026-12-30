"""New paper pairs reserved for the highlight geometry experiment.

Download only on explicit request. Keep all missing items on the register.
The original article text and synthetic annotations stay outside the repo.
"""
import json
from pathlib import Path
import re
import sys
from folio_further import fetch
from folio_holdout import HERE, OUT, pin, prepare, sha


def select(folder):
    folder = folder / "data" / "sentence_alignment"
    raw = (folder / "train.json").read_bytes()
    assert sha(raw) == "c06f6a9c802cdecb4730e0ef7a4e1f7fbcdded2595791ea3b44970cf0f1b8fc7"
    rows = json.loads(raw)
    order = sorted(rows, key=lambda k: sha(("pageferry-20261227/" + k).encode()))
    ids = [rows[k]["arxiv_link"].split("/abs/")[-1] for k in order]
    used = set(ids[:316])
    for part in ("dev", "test"):
        data = json.loads((folder / (part + ".json")).read_bytes())
        used.update(x["arxiv_link"].split("/abs/")[-1] for x in data.values())
    sample = ids[316:380]
    assert len(set(ids)) == 526 and len(used) == 541
    assert len(set(sample)) == 64 and used.isdisjoint(sample)
    assert all(re.fullmatch(r"(?:[0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})", x) for x in sample)
    choices = {f"fl{i:02d}": dict(article=x) for i, x in enumerate(sample, 1)}
    files = ("folio_transfer.py", "folio_further.py", "folio_holdout.py", "folio_crossfield.py",
             "folio_supplement.py", "acl_stage.py", "grade.py", "gold.py", "match.mjs")
    receipt = pin(OUT / "plan.json", dict(
        choices=choices, train=sha(raw),
        inputs={name: sha((HERE / name).read_bytes()) for name in files},
        previous="2ceb610f5431bc67ea6856dc29374977f47eb2cf6e12d6fbe2810137c8746745",
        policy="Separate test of translated highlight geometry on 64 more pairs. "
               "Lock the reader before preparing any highlights. Prepare all with Pagewise. "
               "No exclusions based on output or score. No replacements. Reopen the PDFs. "
               "Compare with the earlier reader, report gains, losses, changed rectangles and "
               "changed automatic decisions separately. Report primarily on printed/ joined "
               "labels. Also include failed papers, edits and unknowns. No tuning on this sample."))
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
