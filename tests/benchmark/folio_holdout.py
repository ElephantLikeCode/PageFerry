"""Select unseen paper editions and run the existing reference preparation on them.
Only --fetch contacts ACL Anthology. Never uploads or republishes any papers.
Set PF_LAB to an empty results directory. Run from the repo root.
"""
import hashlib
import json
import os
from pathlib import Path
import sys
import time
import urllib.error
import urllib.request
import zlib

HERE = Path(__file__).resolve().parent
OUT = Path(os.environ["PF_LAB"]).resolve()
def sha(b):
    return hashlib.sha256(b).hexdigest()

def pin(p, obj):
    assert p.resolve().is_relative_to(OUT) and not p.is_symlink()
    p.parent.mkdir(parents=True, exist_ok=True)
    data = obj if isinstance(obj, bytes) else (json.dumps(obj, sort_keys=True, separators=(",", ":"))+"\n").encode()
    if not p.exists():
        with p.open("xb") as fd:
            fd.write(data)
    assert p.read_bytes() == data
    return sha(data)

def plan():
    catalog = json.loads((HERE/"acl-catalog.json").read_bytes())
    assert catalog["commit"] == "e338cafdb85b80593a280a03b1a7ad5ba6a8764d"
    choices = {}
    for i,name in enumerate(["2024.acl","2024.emnlp","2025.acl","2025.emnlp"]):
        data = catalog["catalog"][name]
        rows = sorted(data["rows"])
        old = {(2*j+1)*len(rows)//16 for j in range(8)}
        available = [r for a,r in enumerate(rows) if a not in old]
        assert len(available)>=6
        ordered = sorted(available, key=lambda r: sha(f"folio-01/{name}/{r[0]}".encode()))
        for j,(n,v1,v2) in enumerate(ordered[:6]):
            assert type(n) is int and n>0 and data["volume"] in ("long","main")
            choices[f"fa{i}{j}"] = {"article":name+"-"+data["volume"]+"."+str(n),"checks":[v1,v2]}
    fixed = {k:sha((HERE/k).read_bytes()) for k in ["acl-catalog.json","acl_stage.py","gold.py","grade.py","folio_holdout.py"]}
    key = pin(OUT/"plan.json",{"choices":choices,"inputs":fixed,"main":"exact page and ordered glyphs from actual output. Report wrong, unknown and missing separately. No replacement. Keep all controls and errors."})
    print("Selected",len(choices),"pairs",key,flush=True)
    return choices

class NoForward(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None

def fetch(choices):
    opener = urllib.request.build_opener(NoForward)
    total=0
    for key,entry in choices.items():
        for i,crc in enumerate(entry["checks"],1):
            url = "https://aclanthology.org/"+entry["article"]+f"v{i}.pdf"
            pdf = OUT/"download"/key/f"v{i}.pdf"
            receipt=pdf.with_suffix(".json")
            if receipt.is_file():
                record=json.loads(receipt.read_bytes())
                assert record["url"]==url
            else:
                stamp=OUT/"last-visit"
                if stamp.exists():
                    time.sleep(max(0,13+float(stamp.read_text())-time.time()))
                stamp.write_text(str(time.time()))
                record={"url":url}
                if total>=240000000:record["status"]="limit"
                else:
                    try:
                        req=urllib.request.Request(url,headers={"User-Agent":"PageFerry/0.9.9 (local reproducibility study of public revisions)"})
                        with opener.open(req,timeout=50) as stream:
                            assert stream.status==200 and stream.geturl()==url
                            b=stream.read(24000001)
                        if len(b)>min(24000000,240000000-total):record["status"]="size"
                        elif not b.startswith(b"%PDF-") or b"%%EOF"not in b[-8192:]:record["status"]="format"
                        elif "%08x"%(zlib.crc32(b)&0xffffffff)!=crc:record["status"]="crc"
                        else:record.update(status="ok",sha256=pin(pdf,b))
                    except urllib.error.HTTPError as e:
                        if e.code not in (404,410):raise
                        record["status"]="http"+str(e.code)
                pin(receipt,record)
            print(key,i,record["status"],flush=True)
            if record["status"]!="ok":break
            assert sha(pdf.read_bytes())==record["sha256"]
            total+=pdf.stat().st_size

def prepare(choices):
    sys.path.insert(0,str(HERE.parent))
    import acl_fetch
    acl_fetch.base=OUT
    import acl_stage
    assert acl_stage.fitz.VersionBind=="1.26.5"
    for k in choices:
        paths=[OUT/"download"/k/f"v{i}.pdf" for i in (1,2)]
        ok=all(p.is_file() and sha(p.read_bytes())==json.loads(p.with_suffix(".json").read_bytes()).get("sha256") for p in paths)
        f=OUT/"prepared"/(k+".json")
        if f.exists():continue
        try:
            outcome=acl_stage.prepare(k,paths) if ok else {"status":"missing"}
        except Exception as e:
            import traceback
            outcome={"status":"preparation","error":type(e).__name__,"line":traceback.extract_tb(e.__traceback__)[-1].lineno}
        pin(f,outcome)
        print(k,outcome["status"],outcome.get("n",0),flush=True)

if __name__=="__main__":
    choices=plan()
    if "--fetch"in sys.argv:fetch(choices)
    if "--prepare"in sys.argv:prepare(choices)
