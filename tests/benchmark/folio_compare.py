"""Reopen every PDF in one Folio study arm with the original scorer.

PF_LAB points at an output directory made by folio_controls, folio_holdout,
folio_confirm or folio_supplement. No paper or local output is published.
The optional --gamma needs an isolated Gamma installation on loopback.
"""
from collections import Counter
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

here = Path(__file__).resolve().parent
root = here.parent.parent
sys.path.insert(0, str(here.parent))
import acl_fetch
base = acl_fetch.base = Path(os.environ["PF_LAB"]).resolve()
from acl_fetch import read, pin, sha
import fitz
import grade

engines = {
    "pfdesk": ("Proof", "44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8"),
    "pffolio": ("Folio", "68e750b1a96ff19d96ba107d5c00a77006b95e71f37de68b15a500fc0ac3ce8e"),
    "pfcitation": ("Folio", "f8c049914c3216b9ed3ce545cf480aad48d41752e744749ec9976dc05f1c024a"),
    "pfproofread": ("Folio", "36b666a97ca4222ad99b3e7db032252e615f5afd4b4e66dfe660e64fa1f8c092"),
    "pfreadback": ("Folio", "6d89d6a8ca2da438a6804484d90513d7cb71121adb9a656d49b9b45e048ac19e"),
    "pfpara": ("Folio", "646e6400b698af031bee0730931cf0854091b976b98b8262c91b63c873d04c65"),
}


def current_folio():
    """Do not reuse a score or run directory for a different engine."""
    actual = sha(root/"qa"/"PageFerry-Folio.html")
    for key in ("pffolio", "pfcitation", "pfproofread", "pfreadback", "pfpara"):
        if actual == engines[key][1]:
            return key
    raise ValueError("Unverified Folio build. Check the compiler and the source revision.")


def sources():
    prepared = base / "prepared"
    if (base/"controls.json").is_file():
        for k, data in read(base/"controls.json").items():
            yield k, data["lock"]
        return
    if (base/"plan.json").is_file():
        keys = read(base/"plan.json")["choices"]
    else:
        keys = read(base/"recovery.json")["pairs"]
    for k in keys:
        item = read(prepared/(k+".json"))
        if item["status"] != "ok":
            print(k, "preparation", item["status"])
            continue
        yield k, item["lock"]

def trial(method, allowed, destination, client):
    if method == "gamma":
        from gamma_review import solve
        _, blocks, initial = solve(*allowed, destination.name, destination, client)
        pin(destination/"flags.json", [{"note":b["content"].strip(),"status":initial[b["id"]]} for b in blocks])
        return
    name, expected = engines[method]
    html = root/"qa"/f"PageFerry-{name}.html"
    assert sha(html) == expected
    subprocess.run(["node",here/"match.mjs",html,*allowed,destination],
                   check=True,cwd=root,timeout=360)

def run(method):
    assert base == grade.DATA and fitz.VersionBind=="1.26.5"
    counts=Counter()
    api=None
    for key, lock in sources():
        assert re.fullmatch(r"(?:f[abc]\d{2,3}|f[defgh]\d{2}|p[cdelxy]\d{3})",key)
        folder=base/"pairs"/key
        assert sha(folder/"lock.json")==lock
        item=read(folder/"lock.json")
        assert sha(folder/"truth.json")==item["gold"] and item["personal"] is False
        files=[folder/"old.pdf",folder/"new.pdf"]
        assert [sha(f) for f in files]==item["input_sha256"]
        output=base/"outputs"/method/key
        assert output.resolve()==output
        receipt=output/"run.json"
        if not receipt.is_file():
            if method=="gamma" and api is None:
                import gamma_local
                from gamma_review import Client
                assert gamma_local.SERVER=="http://127.0.0.1:19041"
                api=Client()
            output.mkdir(parents=True, exist_ok=True)
            if list(output.iterdir()):
                raise ValueError("Incomplete previous attempt. Preserve the evidence and use a separate output tree.")
            tick=time.monotonic()
            run_info=dict(tool=method,key=key,input_sha256=item["input_sha256"])
            if method in engines:
                run_info["qa"] = engines[method][1]
            try:
                trial(method,files,output,api)
                run_info.update(ok=True)
            except Exception as e:
                run_info.update(ok=False,error=type(e).__name__,code=getattr(e,"code",None))
            run_info.update(sec=round(time.monotonic()-tick,3),
                            out={p.name:sha(p) for p in output.iterdir() if p.is_file()})
            pin(receipt,run_info)
            if run_info.get("code") in (401,403,429,507):
                raise RuntimeError("Local service stopped the study")
        result=read(receipt)
        if method in engines and result.get("qa") != engines[method][1]:
            raise ValueError("The stored run used a different Folio build.")
        assert result["input_sha256"]==[sha(p) for p in files]
        assert all(sha(output/f)==value for f,value in result["out"].items())
        with fitz.open(files[1]) as doc:
            record=grade.grade_one(folder,method,doc,{})
        assert len(record["rows"])==3*item["n"]
        print(key,method,item["n"],record["state"],record["issues"],flush=True)
        pin(base/"scores"/method/(key+".json"),record)
        for r in record["rows"]:
            label=r["result"]
            if r["kind"]=="unknown" and label=="unsafe":
                label="placed_unknown"
            counts[r["method"],r["kind"],label]+=1
        fitz.TOOLS.store_shrink(75)
    assert counts
    for parts,n in sorted(counts.items()):
        print(*parts,n)

if __name__=="__main__":
    folio = current_folio()
    if "--folio-only" not in sys.argv:
        run("pfdesk")
    run(folio)
    if "--gamma" in sys.argv:
        run("gamma")
