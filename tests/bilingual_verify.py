"""Check alert membership and saved annotations using two independent engines."""
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
import fitz
from verify_site import mupdf, pdfium, norm

def read(f):
    return json.loads(f.read_bytes())


def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()


def check(reader,inputs,run):
    counts=Counter()
    for k,hashes in read(inputs/"manifest.json").items():
        dest=run/k
        data=read(dest/"run.json")
        base=inputs/k
        assert data["hashes"]==hashes and data["stamp"]==sha(reader)
        assert all(sha(base/f)==digest for f,digest in hashes.items())
        items=read(base/"truth.json")
        goals={i for i,r in enumerate(items,1) if r["goal"]}
        alerts=set(data["issued"])
        assert len(alerts)==len(data["issued"])
        extra=alerts-goals
        misses=goals-alerts
        counts.update(total=len(items),expected=len(goals),found=len(alerts&goals),
                      false=len(extra),missed=len(misses))
        if extra or misses:
            print(k,"false alerts",sorted(extra),"misses",sorted(misses))
        if data["mode"]=="save":
            output=dest/"copy.pdf"
            assert sha(output)==data["pdf"]
            assert goals==alerts and set(data["edited"])<=goals
            assert sorted(data["kept"])==list(range(1,len(items)+1))
            before,old=mupdf((base/"new.pdf").read_bytes())
            after,got=mupdf(output.read_bytes())
            assert not old and before==after
            other=pdfium(output.read_bytes())
            if got!=other:
                print("Readers differ",k,list(set(got)-set(other))[:2],list(set(other)-set(got))[:2])
            assert got==other
            with fitz.open(output) as saved,fitz.open(base/"new.pdf") as pdf:
                assert len(pdf)==len(saved)
                assert all(page.read_contents()==saved[page.number].read_contents() for page in pdf)
            expected=[]
            for i,ref in enumerate(items,1):
                body=ref["amended"] if i in data["edited"] else ref["note"]
                expected.append((ref["to"],ref["author"],body,norm(ref["word"])))
            assert sorted(expected)==got,(k,set(expected)-set(got),set(got)-set(expected))
            counts.update(verified=len(got),confirmed=len(data["edited"]))
    print(dict(counts))


if __name__=="__main__":
    if not __debug__:
        raise SystemExit("Assertions are required")
    check(*map(Path,sys.argv[1:]))
