"""Reserved sample for a second investigation of broken words.

Build pagewise indexes for every item from the beginning. Never use the
simulated labels to choose which papers to include. Download public revisions
only on explicit --fetch. Missing editions are recorded and never replaced.
"""
import json
from pathlib import Path
import re
import sys
import urllib.error
from folio_holdout import HERE, OUT, pin, prepare, sha
from folio_crossfield import fetch_papers


def select(folder):
    root=folder/"data/sentence_alignment"
    raw=(root/"train.json").read_bytes()
    assert sha(raw)=="c06f6a9c802cdecb4730e0ef7a4e1f7fbcdded2595791ea3b44970cf0f1b8fc7"
    rows=json.loads(raw)
    order=sorted(rows, key=lambda k: sha(("pageferry-20261227/"+k).encode()))
    ids=[rows[k]["arxiv_link"].split("/abs/")[-1] for k in order]
    used=set(ids[:268])
    for f in ("test","dev"):
        part=json.loads((root/(f+".json")).read_bytes())
        used.update(row["arxiv_link"].split("/abs/")[-1] for row in part.values())
    fresh=ids[268:316]
    assert len(set(ids))==526 and len(used)==493 and len(set(fresh))==48 and used.isdisjoint(fresh)
    assert all(re.fullmatch(r"(?:[0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})",s) for s in fresh)
    files=["folio_further.py","folio_crossfield.py","folio_holdout.py","folio_supplement.py",
           "acl_stage.py","gold.py","grade.py"]
    choices={f"fj{i:02d}":{"article":k} for i,k in enumerate(fresh,1)}
    receipt=pin(OUT/"plan.json",dict(
        choices=choices, train=sha(raw), inputs={f:sha((HERE/f).read_bytes()) for f in files},
        previous="bdfd5b9145fdc07a8000ff009d6968853840f9f313a22c5ae54fe7e2ad150762",
        policy="Use Pagewise for all papers. Freeze any new candidate before preparing any marks. "
        "No replacements. Compare exact printed+joined and joined separately. Report off-target, "
        "held, rewrites, unknown and failures. Reopen the exported PDFs. No parameter selection "
        "using this sample. Keep any follow-up diagnosis separate."))
    print("Registered",len(choices),receipt,flush=True)
    return choices


def fetch(choices):
    remaining=dict(choices)
    skipped=0
    for k in choices:
        receipt=OUT/"exceptions"/(k+".json")
        if receipt.exists():
            assert json.loads(receipt.read_bytes())["status"]=="http500"
            del remaining[k]
            skipped+=1
    while skipped<3:
        try:
            fetch_papers(remaining)
            return
        except urllib.error.HTTPError as exc:
            if exc.code!=500:
                raise
            key,edition=next((k,i) for k,x in remaining.items() for i in (1,2)
                if exc.url=="https://arxiv.org/pdf/"+x["article"]+f"v{i}")
            pin(OUT/"exceptions"/(key+".json"),dict(status="http500",edition=edition))
            print(key,edition,"http500",flush=True)
            del remaining[key]
            skipped+=1
    raise RuntimeError("Multiple server errors. Check the source.")


if __name__=="__main__":
    selection=select(Path(sys.argv[1]))
    if "--fetch" in sys.argv:
        fetch(selection)
    if "--prepare" in sys.argv:
        from folio_supplement import Pagewise,st
        st.Index=Pagewise
        prepare(selection)
