"""Reopen every PDF in one Folio study arm with the original scorer.

PF_LAB points at an output directory made by folio_controls, folio_holdout,
folio_confirm or folio_supplement. No paper or local output is published.
The optional --gamma and --gamma-only need an isolated Gamma installation
on loopback. --automatic-supplement preserves a failed combined export,
then retries only its automatic output in a new, linked directory.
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
    "pfsafe": ("Folio", "be5aaa6dccb9e78e9745cd7d969a8b88b261b5d4818c0a00b0d06686f454b85e"),
    "pfleaf": ("Folio", "bdfd5b9145fdc07a8000ff009d6968853840f9f313a22c5ae54fe7e2ad150762"),
    "pfrank": ("Folio", "2ceb610f5431bc67ea6856dc29374977f47eb2cf6e12d6fbe2810137c8746745"),
    "pflift": ("Folio", "7752b8c54566a26928480aa045db112943d8c891d571daa6677ba4078335dcb7"),
    "pfanchor7": ("Folio", "ce99a188f20a6d6fddea2fc3d9fbeafe1757957fcb6640d20f98a56af873ec6c"),
    "pfanchor8": ("Folio", "17e6a585e6d1ea2541a2d6931d45817d25707cc7c5037c5140e5254ea6434ad5"),
    "pfcolumn12": ("Folio", "e8db5913aa584ce556684541b1b517b046c9c7fd2d6f63bbb312b6865edb9de3"),
    "pfparagraph11": ("Folio", "27564a64132ba3f82096b8a71a3bc593092a211150093143fece76ae723731d1"),
    "pfpages": ("Folio", "6d10d273148bf412b17747fa649f39306b6ca6ae31242b1529cbe058ec2ef695"),
    "pfproof9": ("Folio", "e7539cb0ed0009ba4e2d36b3972a079f71c7f83c37d9ede188a1e8d6d9ee6f0f"),
    "pfpress": ("Folio", "9328fafae3f6ccdb96f94955bc81fce2c17b9fbb4c44abc27db91d61a7763d77"),
}


def current_folio():
    """Do not reuse a score or run directory for a different engine."""
    actual = sha(root/"qa"/"PageFerry-Folio.html")
    for key, (bundle, pin) in engines.items():
        if bundle == "Folio" and actual == pin:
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
    try:
        subprocess.run(["node",here/"match.mjs",html,*allowed,destination],
                       check=True,cwd=root,timeout=360,capture_output=True)
    except subprocess.CalledProcessError as failure:
        (destination/"run.log").write_bytes(failure.stdout + failure.stderr)
        raise


def supplement(method, key, files, prior):
    """Keep the two receipts separate. A missing suggested.pdf here is
    unavailable, never a zero-match run. Only handle a writer failure."""
    assert method in ("pfreadback", "pfpara")
    assert prior == base/"outputs"/method/key and prior.resolve() == prior
    failure = read(prior/"run.json")
    assert failure["ok"] is False and failure["tool"] == method and failure["key"] == key
    assert failure["qa"] == engines[method][1]
    assert failure["input_sha256"] == [sha(f) for f in files]
    assert failure["out"]["run.log"] == sha(prior/"run.log")
    assert b"writeCopy" in (prior/"run.log").read_bytes()
    name = method + "solo"
    folder = base/"outputs"/name/key
    assert folder.resolve() == folder
    receipt = folder/"run.json"
    if not receipt.exists():
        folder.mkdir(parents=True,exist_ok=False)
        # match.mjs recognises this basename and skips only the second PDF.
        dest = folder/"mz-auto"
        dest.mkdir()
        tick = time.monotonic()
        info = dict(tool=name, key=key, qa=failure["qa"], mode="automatic only",
                    input_sha256=failure["input_sha256"], supplement=sha(prior/"run.json"))
        try:
            trial(method,files,dest,None)
            info.update(ok=True)
        except Exception as exc:
            info.update(ok=False,error=type(exc).__name__)
        for f in dest.iterdir():
            assert f.name in ("raw.pdf","positions.json","run.log") and f.is_file()
            f.rename(folder/f.name)
        info.update(sec=round(time.monotonic()-tick,3),
                    out={p.name:sha(p) for p in folder.iterdir() if p.is_file()})
        pin(receipt,info)
    result = read(receipt)
    assert result["ok"] and result["tool"] == name and result["key"] == key
    assert result["mode"] == "automatic only" and result["supplement"] == sha(prior/"run.json")
    assert result["qa"] == failure["qa"] and result["input_sha256"] == failure["input_sha256"]
    assert set(result["out"]) == {"positions.json", "raw.pdf"}
    assert all(sha(folder/f)==s for f,s in result["out"].items())
    return name

def run(method):
    assert base == grade.DATA and fitz.VersionBind=="1.26.5"
    counts=Counter()
    api=None
    used=0
    for key, lock in sources():
        assert re.fullmatch(r"(?:f[abc]\d{2,3}|f[defghijklmnopqrstu]\d{2}|p[cdelmxyz]\d{3})",key)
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
            if method=="gamma":
                needed=sum(f.stat().st_size for f in files)
                assert 0 < needed <= 75_000_000
            if method=="gamma" and (api is None or used+needed>75_000_000):
                import gamma_local
                from gamma_review import Client
                assert gamma_local.SERVER=="http://127.0.0.1:19041"
                api=Client()
                used=0
            if method=="gamma":
                used+=needed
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
        actual=method
        if not result["ok"] and method in ("pfreadback","pfpara") and "--automatic-supplement" in sys.argv:
            actual=supplement(method,key,files,output)
            print(key,method,"writer failed; automatic-only supplement",actual,flush=True)
        with fitz.open(files[1]) as doc:
            record=grade.grade_one(folder,actual,doc,{})
        assert len(record["rows"])==3*item["n"]
        print(key,actual,item["n"],record["state"],record["issues"],flush=True)
        pin(base/"scores"/actual/(key+".json"),record)
        for r in record["rows"]:
            if actual!=method and r["method"]==actual+"_all":
                counts[r["method"],r["kind"],"unavailable"]+=1
                continue
            label=r["result"]
            if r["kind"]=="unknown" and label=="unsafe":
                label="placed_unknown"
            counts[r["method"],r["kind"],label]+=1
        fitz.TOOLS.store_shrink(75)
    assert counts
    for parts,n in sorted(counts.items()):
        print(*parts,n)

if __name__=="__main__":
    if "--gamma-only" not in sys.argv:
        folio = current_folio()
        if "--folio-only" not in sys.argv:
            run("pfdesk")
        run(folio)
    if "--gamma" in sys.argv or "--gamma-only" in sys.argv:
        run("gamma")
