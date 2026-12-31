"""Build a role challenge from the registered *public* publisher files.

Provide PF_LAB and run after folio_roleset.py. If --available is given,
stage only the complete downloads. No matcher or prediction is read.
"""
import argparse
import contextlib
import hashlib
import json
from pathlib import Path
import re

import fitz

from folio_holdout import OUT, HERE, pin, sha
from folio_rolecases import Volume, pick
from folio_xmlwindow import unpack
from gold import boxes, points_in, rects

PLAN = "2d4f087b55753a6ece9cd459451d90326e3b1e225ddfc6a1db90fc80bfc59c64"
PILOT = "ccf77cda6d94d510323c38095dafea1ae58de7a54d11a3ad70c362005fa2f736"


def read(p):
    return json.loads(p.read_bytes())


def checked(path, item, ceiling):
    h, n = item
    assert re.fullmatch("[a-f0-9]{40}", h)
    assert not path.is_symlink() and 0 < path.stat().st_size == n <= ceiling
    data = path.read_bytes()
    assert hashlib.sha1(f"blob {n}\0".encode()+data).hexdigest() == h
    return data


def stage(key, spec, raw, parts, folder, seed):
    receipt = {"source": [sha(x) for x in raw], "xml": [sha(x) for x in parts]}
    lock = folder/"lock.json"
    if lock.exists():
        item = read(lock)
        assert all(item[tag] == v for tag, v in receipt.items())
        assert item["seed"] == seed and item["personal"] is False
        if item["status"] == "ok":
            for name,h in item["outputs"].items():
                assert name in ("old.pdf","new.pdf","truth.json")
                assert sha((folder/name).read_bytes()) == h
        return item
    with contextlib.ExitStack() as stack:
        docs, volumes = [], []
        for i, v in enumerate(sorted(spec["blobs"])):
            d = stack.enter_context(fitz.open(stream=raw[i], filetype="pdf"))
            assert not d.needs_pass and all(not list(page.annots()) for page in d)
            docs.append(d)
            xml = unpack(parts[i], spec["article"], v)
            volumes.append(Volume(d, xml))
        pairs = pick(*volumes, seed)
        status = "ok" if pairs else ("no-headings" if pairs is None else "empty")
        item = dict(receipt, status=status, n=len(pairs or ()), seed=seed, personal=False)
        if status != "ok":
            pin(lock,item)
            return item
        truth = {}
        for index, (kind, u, alternatives) in enumerate(pairs,1):
            code = f"case-{index:04d}"
            truth[code] = {"role":kind,"before":u.compact(),
                           "after": {name:dest.compact() for name,dest in alternatives.items()}}
            page = docs[0][u.page]
            mark = page.add_highlight_annot(boxes(volumes[0].sheets[u.page], u.stops))
            mark.set_info(content=code, title="Reader")
            mark.update()
        old = docs[0].tobytes(garbage=0,no_new_id=True)
        seen = set()
        # Verify every actual source rectangle, not the proposed quad.
        with fitz.open(stream=old,filetype="pdf") as pdf:
            assert len(pdf)==len(docs[0])
            for page in pdf:
                for a in page.annots():
                    id_ = a.info["content"]
                    assert id_ in truth and id_ not in seen and a.type[1]=="Highlight"
                    seen.add(id_)
                    picks = points_in(volumes[0].sheets[page.number],rects(a))
                    assert truth[id_]["before"] == [page.number,picks]
        assert seen==set(truth)
        item["outputs"] = {name:pin(folder/name,data) for name,data in (
            ("old.pdf",old), ("new.pdf",raw[1]), ("truth.json",truth))}
        pin(lock,item)
        return item


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--available",action="store_true")
    cli.add_argument("--chapters",action="store_true")
    cli.add_argument("--pilot",nargs=2,type=Path,metavar=("PAIRS","XML"))
    args=cli.parse_args()
    assert fitz.VersionBind=="1.26.5" and __debug__
    assert not OUT.is_relative_to(HERE.parents[1])
    src,xml = args.pilot if args.pilot else (OUT,OUT/"xml")
    if args.chapters:
        from folio_chapterset import PLAN as h
        assert not args.pilot
    else:
        h = PILOT if args.pilot else PLAN
    manifest=src/"plan.json"
    assert sha(manifest.read_bytes())==h
    data=read(manifest)
    if not args.pilot:
        for name, digest in data["scripts"].items():
            assert sha((HERE/name).read_bytes())==digest
        assert sha((HERE.parent/"shuffle.py").read_bytes())==data["layout"]
    result = {}
    for k, spec in sorted(data["choices"].items()):
        assert re.fullmatch(r"jc[0-9]{2}" if args.chapters else r"(gu|hr)[0-9]{2}",k)
        if (src/"exceptions"/(k+".json")).exists():
            result[k] = dict(status="missing")
            continue
        order = sorted(spec["blobs"])
        pdfs = [src/"download"/k/("v"+v+".pdf") for v in order]
        files = [xml/("elife-preprint-"+spec["article"]+"-v"+v+".xml") for v in order]
        if args.available and not all(p.exists() for p in pdfs+files):
            continue
        raw=[checked(p,spec["blobs"][v],5000000) for p,v in zip(pdfs,order,strict=True)]
        if args.pilot:
            parts = [p.read_bytes() for p in files]
            ref=read(HERE.parents[1]/"docs/folio/origins.json")["papers"][k]
            assert [sha(x) for x in parts] == ref["digests"]
        else:
            parts=[checked(p,spec["xml"][v],400000) for p,v in zip(files,order,strict=True)]
        folder=OUT/"pairs"/k
        seed=("rolepilot-v1" if args.pilot else data["seed"])+"/"+spec["article"]
        row=stage(k,spec,raw,parts,folder,seed)
        result[k]=dict(status=row["status"],n=row["n"],lock=sha((folder/"lock.json").read_bytes()))
        print(k,row["status"],row["n"],flush=True)
    print("Available",len(result),sum(x.get("n",0) for x in result.values()))
    if len(result)==72:
        print("Ready",pin(OUT/"ready.json",dict(plan=h,records=result)))

if __name__=="__main__":
    main()
