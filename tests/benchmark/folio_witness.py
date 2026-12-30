"""Independent boundary evidence for notes without a labelled destination.

Run with PF_LAB set to one prepared group. Redirect stdout to a private
JSONL file. No predictions, document text, paths or note contents are used
as output. These secondary candidates are never added to the gold labels.
"""
from pathlib import Path
import json
import os
import re
import sys
import gc

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import acl_fetch
acl_fetch.base = Path(os.environ["PF_LAB"]).resolve()
from acl_boundary import BoundaryIndex
from acl_blind import assign, fingerprint
from acl_stage import fitz, read, sha


def inspect(folder, seal):
    assert fitz.VersionBind == "1.26.5"
    key = folder.name
    assert re.fullmatch(r"f[efhijklmnopqrstuvwx]\d\d|pm\d{3}", key)
    assert sha(folder/"lock.json") == seal
    lock = read(folder/"lock.json")
    assert lock["personal"] is False and lock["group"] == "edition"
    assert sha(folder/"truth.json") == lock["gold"]
    files = [folder/"old.pdf", folder/"new.pdf"]
    assert [sha(p) for p in files] == lock["input_sha256"]
    truth = read(folder/"truth.json")
    assert len(truth) == lock["n"]
    subset = {k:v for k,v in truth.items() if v["kind"] == "unknown"}
    result = {}
    if subset:
        with fitz.open(files[0]) as a, fitz.open(files[1]) as b:
            old = BoundaryIndex(a)
            new = BoundaryIndex(b)
            for note, spec in sorted(subset.items()):
                assert re.fullmatch(r"case-\d{4}", note)
                hit, reason = assign(old, new, spec)
                entry = {"why": reason}
                if hit:
                    entry["target"] = fingerprint(hit["page"], hit["after"])
                    entry["left"] = hit["left"]
                    entry["right"] = hit["right"]
                result[note] = entry
    return {"key":key, "lock":seal, "checks":result}


if __name__ == "__main__":
    base = Path(os.environ["PF_LAB"]).resolve()
    if (base/"recovery.json").exists():
        candidates = read(base/"recovery.json")["pairs"]
    else:
        candidates = read(base/"plan.json")["choices"]
    for name in sorted(candidates):
        prepared = read(base/"prepared"/(name+".json"))
        if prepared["status"] != "ok":
            continue
        print(json.dumps(inspect(base/"pairs"/name, prepared["lock"])), flush=True)
        fitz.TOOLS.store_shrink(100)
        gc.collect()
