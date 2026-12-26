"""Compare two already-written annotation transfer results against shuffle.py.
No network, no invocation of either application. Each case-XXXX must come
from a single regular highlight in the input. Duplicate pages have no
unique answer, so any write on them is reported separately.
"""
import sys, re, json, hashlib
from collections import Counter
from pathlib import Path
import fitz
from shuffle import lines, under

def read_pdf(path,truth):
    saved={}
    with fitz.open(path) as doc:
        for page in doc:
            marks=list(page.annots())
            if not marks:continue
            text=lines(page)
            for a in marks:
                key=re.search(r"case-[0-9]{4}$",a.info["content"].strip())
                if not key or key.group() not in truth:raise ValueError("Unexpected annotation")
                assert a.type[1]=="Highlight"
                v=a.vertices
                assert v and not len(v)%4
                assert key.group() not in saved
                saved[key.group()]=(page.number,under(text,[fitz.Quad(v[n:n+4]).rect for n in range(0,len(v),4)]))
    return saved

def compare(pair,outputs):
    truth=json.loads((pair/"truth.json").read_text(encoding="utf8"))
    source=read_pdf(pair/"old.pdf",truth)
    assert set(source)==set(truth)
    for key,(page,points) in source.items():
        assert page==truth[key]["source"] and points==truth[key]["indices"],key
    def classify(dest,x):
        if x is None:return "unwritten"
        page,points=x
        if page not in dest["pages"]:return "wrong_page"
        if points==dest["indices"]:return "exact"
        got=set(map(tuple,points))
        expected=set(map(tuple,dest["indices"]))
        if not got & expected:return "disjoint"
        if got>expected:return "extra"
        return "other_range"
    results={}
    for tool,path in outputs.items():
        saved=read_pdf(path,truth)
        table={key:classify(dest,saved.get(key)) for key,dest in truth.items()}
        details={}
        for cohort,kind in [("unique",1),("ambiguous",2)]:
            keys=[key for key,x in truth.items() if len(x["pages"])==kind]
            counts=Counter(table[k] for k in keys)
            details[cohort]=dict(n=len(keys),**dict(sorted(counts.items())))
        details["width"]={k:Counter(table[a] for a,x in truth.items() if x["width"]==k and len(x["pages"])==1) for k in sorted({t["width"] for t in truth.values()})}
        results[tool]=details
    sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    return {"hashes":{k:sha(f) for k,f in dict(old=pair/"old.pdf",new=pair/"new.pdf",**outputs).items()},"scores":results}

if __name__=="__main__":
    if len(sys.argv)!=4:raise SystemExit("python tests/compare_outputs.py PAIR_DIR PAGEFERRY.pdf REFERENCE.pdf")
    pair,a,b=map(Path,sys.argv[1:])
    print(json.dumps(compare(pair,{"pageferry":a,"reference":b}),indent=2))
