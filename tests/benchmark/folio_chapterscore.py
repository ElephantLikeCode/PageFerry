"""Verify the default, grouped and earlier reader with two PDF engines.

When the group has no eligible entries the default copy is used unchanged.
An empty selection makes no file. Unwritten and uncheckable stay separate.
Use --available only while a browser pass is still in progress.
"""
from collections import Counter
import argparse
import re
import fitz

from folio_chapterset import PLAN
from folio_rolebuild import PILOT, PLAN as EARLIER, read
from folio_roleset import READING
from folio_rolescore import reopened
from folio_holdout import OUT, pin, sha

CURRENT = "864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb"


def inspect(key, ready, folder, run, arm):
    pair=OUT/"pairs"/key
    lock=read(pair/"lock.json")
    assert run["lock"]==ready["lock"]==sha((pair/"lock.json").read_bytes())
    assert lock["personal"] is False
    for path in ("new.pdf", "old.pdf", "truth.json"):
        assert sha((pair/path).read_bytes())==lock["outputs"][path]
    truth=read(pair/"truth.json")
    classes=[row["role"] for _,row in sorted(truth.items())]
    assert len(classes)==ready["n"]
    for name in ("site.pdf","group.pdf"):
        assert (folder/name).is_file()==(name in run["outputs"])
    info=run["rec"]
    assert len(info["codes"])==len(classes)
    result=dict(classes=classes,index=info["codes"])
    with fitz.open(pair/"new.pdf") as document:
        cache={}
        auto,actual=reopened(folder/"site.pdf",truth,document,cache)
        assert sum(bool(v) for v in actual.values())==info["kept"]
        result["auto"]=auto
        if arm=="chapters":
            extra=info["extra"]
            choices=extra["eligible"]
            assert len(choices)==len(classes) and re.fullmatch(r"[.rg]+",choices)
            result.update(eligible=choices,clicks=extra["clicks"])
            if "g" in choices:
                group,after=reopened(folder/"group.pdf",truth,document,cache)
                for note,cue in zip(sorted(truth),choices,strict=True):
                    if cue=="g":
                        assert not actual[note] and len(after[note])==1
                    else:
                        assert after[note]==actual[note]
                result["group"]=group
            else:
                assert not (folder/"group.pdf").exists()
                result["group"]=auto
    return result


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--available", action="store_true")
    cli.add_argument("--previous", action="store_true")
    args=cli.parse_args()
    assert __debug__ and fitz.VersionBind=="1.26.5"
    ready=read(OUT/"ready.json")
    expected={PILOT:"gu", EARLIER:"hr", PLAN:"jc"}[ready["plan"]]
    if args.previous:
        assert ready["plan"]==PLAN
    arm="voices" if args.previous else "chapters"
    result={}
    for key,row in sorted(ready["records"].items()):
        assert re.fullmatch(expected+"[0-9]{2}",key)
        if row["status"]!="ok":
            result[key]=dict(status=row["status"])
            continue
        folder=OUT/"outputs"/arm/key
        run=folder/"run.json"
        if args.available and not run.is_file():
            continue
        data=read(run)
        assert data["site"]==(READING if args.previous else CURRENT)
        assert data["plan"]==ready["plan"]
        for name,digest in data["outputs"].items():
            assert name in ("site.pdf","group.pdf") and sha((folder/name).read_bytes())==digest
        stamp=sha(run.read_bytes())
        path=OUT/"score"/arm/(key+".json")
        if path.is_file():
            saved=read(path)
            assert saved["input"]==stamp
            section=saved["result"]
        else:
            section=inspect(key,row,folder,data,arm)
            pin(path,dict(input=stamp,result=section))
        result[key]=section
        print(key,section["auto"]["raw"],section.get("group",{}).get("raw",""),flush=True)
        fitz.TOOLS.store_shrink(90)
    for mode in (["auto"] if args.previous else ["auto","group"]):
        table=Counter()
        for record in result.values():
            if "status" in record:
                continue
            table.update(zip(record["classes"],record[mode]["raw"],strict=True))
        print(mode,sum(table.values()),sorted(table.items()))
    if len(result)==72:
        print("Score",pin(OUT/("result-"+arm+".json"),result))


if __name__=="__main__":
    main()
