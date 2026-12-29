"""Separate recovery arm for inputs rejected by the original NUL delimiter.
Use PF_LAB for the *new* receipts. Pass the original results directory as
the sole argument. The original raw inputs and preparation outcomes stay
read-only. Only the reference index changes, never the reader's inputs.
"""
from pathlib import Path
import json
import os
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import acl_fetch
out=acl_fetch.base=Path(os.environ["PF_LAB"]).resolve()
import acl_stage as st
from acl_fetch import pin, read, sha
assert st.fitz.VersionBind=="1.26.5"

class Pagewise(st.Index):
    """Keep all NULs. No boundary character is inserted into PDF text."""
    def __init__(self,doc):
        self.text=[st.lines(p) for p in doc]
        self.data=[st.join(t) for t in self.text]
        self.first=[]
        for vals,chars in self.data:
            positions=[]
            for string,indices in vals:
                table={}
                for n,i in enumerate(indices):
                    table.setdefault(chars[i],n)
                positions.append(table)
            self.first.append(positions)
        self.pages=[[t[0][i][0] for t in self.data] for i in (0,1)]

    def unique(self,phrase,m):
        if not phrase or "\0" in phrase:
            return None
        hit=None
        for page,text in enumerate(self.pages[m]):
            pos=text.find(phrase)
            if pos<0:
                continue
            if hit is not None or text.find(phrase,pos+1)>=0:
                return None
            hit=(page,pos)
        return hit

def main(original):
    assert out!=original and not out.is_relative_to(original)
    plan=read(original/"plan.json")
    assert plan["inputs"]["acl_stage.py"]==sha(Path(st.__file__))
    st.Index=Pagewise
    result={}
    for k in sorted(plan["choices"]):
        prior=read(original/"prepared"/(k+".json"))
        if prior!={"error":"AssertionError","line":69,"status":"preparation"}:
            continue
        paths=[original/"download"/k/f"v{i}.pdf" for i in (1,2)]
        assert all(sha(p)==read(p.with_suffix(".json"))["sha256"] for p in paths)
        for p in paths:
            with st.fitz.open(p) as doc:
                assert any("\0" in s for s in Pagewise(doc).pages[0])
        result[k]=st.prepare(k,paths)
        pin(out/"prepared"/(k+".json"),result[k])
        print(k,result[k]["status"],result[k].get("n",0),flush=True)
    assert result
    pin(out/"recovery.json",{"original":sha(original/"plan.json"),"index":sha(Path(__file__)),"pairs":result})
if __name__=="__main__":
    main(Path(sys.argv[1]).resolve())
