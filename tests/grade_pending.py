"""Read actual copies exported by review_pending.mjs. Geometry only, no meaning judgment."""
import sys,json,hashlib
from collections import Counter,defaultdict
from pathlib import Path
import fitz
from compare_outputs import read_pdf

def read(path):return json.loads(path.read_text(encoding="utf8"))
def grade(name,more):
    assert name in ("inbox","fresh","library","middle")
    origin=Path("qa/carry")/name
    informed="--correct" in sys.argv
    target=Path("qa/ideal" if informed else "qa/first-choice" if more else "qa/pending")/name
    actions=read(target/"actions.json")
    truth=read(origin/"truth.json")
    out=target/("corrected.pdf" if informed else "suggested.pdf")
    written=read_pdf(out,truth)
    auto=read_pdf(origin/"current.pdf",truth)
    assert set(auto)==set(truth)-set(actions)
    assert set(written)==set(auto)|{k for k in actions if actions[k]=="confirm"}
    assert all(written[k]==auto[k] for k in auto)
    with fitz.open(out) as a,fitz.open(origin/"new.pdf") as b:
        assert len(a)==len(b) and all(p.get_text()==q.get_text() for p,q in zip(a,b))
    counts=Counter()
    categories=defaultdict(Counter)
    by_action=defaultdict(Counter)
    for k,v in truth.items():
        actual=written.get(k)
        if actual is None:result="held" if v["page"] is not None else "absent"
        elif v["page"] is None:result="spurious"
        elif actual[0]!=v["page"]:result="wrong_page"
        else:result="exact" if actual[1]==v["after"] else "other_range"
        counts[result]+=1
        categories[v["class"]][result]+=1
        by_action[actions.get(k,"auto")][result]+=1
    summary=dict(total=len(truth),auto=len(auto),confirmed=len(written)-len(auto),
                 outcomes=counts,by_group=categories,by_action=by_action,pdf=hashlib.sha256(out.read_bytes()).hexdigest())
    (target/"outcomes.json").write_text(json.dumps(summary,indent=2),encoding="utf8")
    print(name,dict(counts),dict(by_action),flush=True)
if __name__=="__main__":
    names=[k for k in sys.argv[1:] if k not in ("--first","--correct")]
    for key in names or ["inbox"]:grade(key,"--first" in sys.argv)
