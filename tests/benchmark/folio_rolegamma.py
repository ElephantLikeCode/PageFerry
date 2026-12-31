"""Compare the registered *public* role challenge against local Gamma PDF.

A localhost-only, independent Gamma 0.5.7 install is required. The usual
client and guest limits apply. Never redirects to a hosted service. No
personal documents or reference locations are supplied to either tool.
"""
import argparse
import time

import gamma_local
from gamma_review import Client, solve
from folio_holdout import OUT, sha, pin
from folio_rolebuild import PLAN, read

HOST = "http://127.0.0.1:19041"


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--local", action="store_true", required=True)
    cli.add_argument("--chapters", action="store_true")
    args = cli.parse_args()
    if args.chapters:
        from folio_chapterset import PLAN as expected
    else:
        expected = PLAN
    assert __debug__ and gamma_local.SERVER == HOST
    assert sha((OUT/"plan.json").read_bytes())==expected
    ready = read(OUT/"ready.json")
    assert ready["plan"] == expected and len(ready["records"])==72
    client = None
    used = 0
    for key, row in sorted(ready["records"].items()):
        if row["status"]!="ok":
            continue
        assert key.startswith("jc" if args.chapters else "hr") and len(key)==4 and key[2:].isdigit()
        pair = OUT/"pairs"/key
        assert sha((pair/"lock.json").read_bytes()) == row["lock"]
        lock = read(pair/"lock.json")
        assert lock["personal"] is False
        pdfs = [pair/n for n in ("old.pdf","new.pdf")]
        for p in pdfs:
            assert not p.is_symlink() and sha(p.read_bytes())==lock["outputs"][p.name]
        out=OUT/"outputs"/"gamma"/key
        if not (out/"run.json").exists():
            amount=sum(p.stat().st_size for p in pdfs)
            assert 0 < amount < 75000000
            if client is None or used+amount > 75000000:
                if client is not None:
                    time.sleep(32)
                client = Client()
                used=0
            used += amount
            time.sleep(3.5)
            folder=OUT/"attempts"/("gamma-"+key+"-"+str(time.time_ns()))
            folder.mkdir(parents=True)
            try:
                _,marks,initial=solve(*pdfs,key,folder,client)
                pin(folder/"flags.json",sorted((m["content"].strip(),initial[m["id"]]) for m in marks))
            except Exception as error:
                pin(folder/"failure.json",dict(kind=type(error).__name__,code=getattr(error,"code",None)))
                raise
            outputs={name:sha((folder/name).read_bytes()) for name in ("raw.pdf","suggested.pdf","flags.json")}
            pin(folder/"run.json",dict(lock=row["lock"],outputs=outputs,mode="gamma-local"))
            assert not out.exists()
            out.parent.mkdir(exist_ok=True,parents=True)
            folder.rename(out)
        saved=read(out/"run.json")
        assert saved["lock"]==row["lock"]
        assert set(saved["outputs"])=={"raw.pdf","suggested.pdf","flags.json"}
        for name,h in saved["outputs"].items():
            assert sha((out/name).read_bytes())==h
        print(key,row["n"],"ok",flush=True)


if __name__=="__main__":
    main()
