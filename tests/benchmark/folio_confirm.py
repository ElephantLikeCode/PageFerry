"""A second, disjoint edition sample. Freeze the plan before inspecting
results. Same cap, HTTP spacing, references and no-replacement policy as
folio_holdout. The four strata have different remaining populations."""
from pathlib import Path
import json
import sys

from folio_holdout import HERE, OUT, sha, pin, fetch, prepare

def roster():
    catalog=json.loads((HERE/"acl-catalog.json").read_bytes())
    assert catalog["commit"]=="e338cafdb85b80593a280a03b1a7ad5ba6a8764d"
    choices={}
    for i,name in enumerate(["2024.acl","2024.emnlp","2025.acl","2025.emnlp"]):
        data=catalog["catalog"][name]
        rows=sorted(data["rows"])
        initial={(2*j+1)*len(rows)//16 for j in range(8)}
        eligible=[r for a,r in enumerate(rows) if a not in initial]
        rest=sorted(eligible,key=lambda r: sha(f"folio-01/{name}/{r[0]}".encode()))[6:]
        n=[5,1,9,9][i]
        assert len(rest)>=n
        for j,(number,v1,v2) in enumerate(sorted(rest,key=lambda r: sha(f"folio-02/{name}/{r[0]}".encode()))[:n]):
            assert type(number) is int and number>0 and data["volume"] in ("long","main")
            choices[f"fb{i}{j}"]={"article":name+"-"+data["volume"]+"."+str(number),"checks":[v1,v2]}
    files=["acl-catalog.json","acl_stage.py","gold.py","grade.py","folio_holdout.py","folio_confirm.py","folio_supplement.py"]
    key=pin(OUT/"plan.json",{"choices":choices,"inputs":{f:sha((HERE/f).read_bytes()) for f in files},
        "main":"Actual automatic PDF. Ordered glyphs and correct page. Show printed, joined, edited and unknown separately. No replacements. Report NUL salvage as a separate supplement."})
    print(len(choices),key,flush=True)
    return choices

if __name__=="__main__":
    rows=roster()
    if "--fetch" in sys.argv: fetch(rows)
    if "--prepare" in sys.argv: prepare(rows)
