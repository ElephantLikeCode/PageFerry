"""Create a privacy-preserving aggregate proof; optional external audit only.
No PDF contents, machine paths or user metadata are included in the JSON file.
"""
from pathlib import Path
import csv,os,collections,json
base=Path('qa')/os.environ.get('PF_RUN','audit')
source=Path(os.environ['PF_AUDIT'])
def read(path):
    with path.open(encoding="utf-8-sig",newline="") as f:return list(csv.DictReader(f))
def counter(rows,key):
    return dict(sorted(collections.Counter(r[key] for r in rows).items()))
def subset(rows):
    allowed=[r for r in rows if r['automatic']=='True']
    unsafe=[r for r in allowed if r['policy']!='auto' or r['first']!='exact']
    return {"n":len(rows),"eligible":len(allowed),"held":len(rows)-len(allowed),
           "expected_target":sum(r["policy"] in ("auto","changed") for r in rows),
           "first_exact":sum(r["first"]=="exact" for r in rows),
           "unsafe_eligible":len(unsafe),
           "written_exact":sum(r["written"]=="exact" for r in allowed),
           "written_other":sum(r["written"]!="exact" for r in allowed)}
rows=read(base/"scores.csv")
old=read(source/"measure/all-tests.csv")
reference=[r for r in old if r["method"]=="default" and r["policy"]=="auto" and r["suite"] in ["outline","body"]]
original=[r for r in old if r["group"]=="fresh-rewrite" and r["method"]=='default']
twelve=json.loads(Path('qa/twelve-check.json').read_text(encoding='utf8'))
assert len(twelve)==12 and all(x["missing"]==x["extra"]==0 for x in twelve)
report=dict(corpus="Development audit, curated by author. Not blind. No personal annotations.",
  comparator="maforn/pdf-annotations-transfer e45f454b9ae01a200ecdb03abc631b3fc9f3d240 (default settings)",
  pairs=len(set(r['tag'] for r in rows)),totals=subset(rows),
  policies={g:subset([r for r in rows if r["policy"]==g]) for g in sorted(set(r["policy"] for r in rows))},
  groups={g:subset([r for r in rows if r["group"]==g]) for g in sorted(set(r["group"] for r in rows))},
  public_unchanged_default=counter(reference,"location"),
  twelve_default=counter(original,"location"),
  twelve_confirmed_separate_replay=len(twelve))
assert len(rows)==1282 and len(original)==12 and len(reference)==report["groups"]["unchanged"]["n"]==1101
assert not report["totals"]["unsafe_eligible"] and not report["totals"]["written_other"]
assert report["totals"]["written_exact"]==report["totals"]["eligible"]
Path("docs/benchmark.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
print({k:v for k,v in report.items() if k in ["pairs","totals","public_unchanged_default","twelve_default"]})
print(report["policies"])
