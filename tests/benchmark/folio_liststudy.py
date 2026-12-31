"""Recount two source lists from observed browser actions on the same pages.

This is a post-hoc review of which items the list exposes. It does not
rescore positions, claim knowledge of user intent or supply new matches.
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[2] / "docs/folio"


def checked(name, digest):
    data = (ROOT / (name + ".json")).read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    return json.loads(data)


def score(actions, task, sections, truth, xml):
    papers = actions["cases"][task]
    assert actions["format"] == "pageferry-origin-list-1"
    assert actions["tasks"] == sections["tasks"]
    printed = sections["roles"][task]
    assert sorted(papers) == sorted(printed) == sorted(truth) == sorted(xml)
    results = {}
    for name, entry in sorted(papers.items()):
        original = printed[name]
        outcome = truth[name]
        observed = xml[name][task]
        assert set(entry)=={"codes","kept"}
        codes = entry["codes"]
        assert len(codes)==len(outcome["kind"]) and re.fullmatch("[.CPHQT]+", codes)
        assert entry["kept"] == sum(x!="." for x in outcome["trial"])
        for i, symbol in enumerate(codes):
            def matches(field):
                return original["source"][i]=="R" and original[field][i]=="A"
            known = outcome["kind"][i] in "PJ"
            results[name,i+1] = dict(
                mark=symbol,
                shown=symbol!=".",
                expected=known and matches("reference"),
                heading=matches("trialAll"),
                moved=outcome["trial"][i]!=".",
                unknown=outcome["kind"][i]=="U",
                missing=known and outcome["trialAll"][i]=="!",
                cited=known and observed["source"][i]=="R" and observed["reference"][i]=="Q",
                copied=observed["source"][i]=="R" and observed["trialAll"][i]=="Q",
            )
    return results


def count(rows, field):
    subset = [r for r in rows.values() if r[field]]
    return sum(r["shown"] for r in subset), len(subset)


def main():
    assert __debug__
    sections = checked("sections", "fd4e1fd2ea2601f2b9eb31e94372180ec66de7f8003cbadb6c899f7a42c71d7c")
    inputs = checked("leaves", "50f480be74a2cd8ab8926b51c7707e8da09a16e4ee9b331ed991a20ac0b9ebc5")
    xml = checked("origins","84de780faba1b7192951594ab7229806fda27522b01e1736325bc0f4a1a639fa")
    earlier = checked("source-index","0b397c692a00389f479a1400ccd2aebb0ef88e5f216c677e08406d0ef27f9469")
    current = checked("source-unpicked","1cffe30371bd6f77608a0c989ffd8df9b2fa0401c3356146b144f707165447c4")
    assert earlier["reader"]=="e918592cea71053222336c3205940a6faf0ab231852f70fb37e774c88a26524e"
    assert current["reader"]=="33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe"
    for task in ("words","ordinary"):
        print(task)
        args = task, sections, inputs["cohorts"]["fresh"][task], xml["papers"]
        left = score(earlier,*args)
        right = score(current,*args)
        assert set(left)==set(right)
        for key in left:
            assert (left[key]["mark"], right[key]["mark"]) in {
                (".","C"), (".","."), ("H","H"), ("P","P"), ("Q","Q"), ("T","T")}
        for rows in (left,right):
            print("Opened / source marks",sum(r["shown"] for r in rows.values()),len(rows),
                  "articles",len(set(k for (k,i),r in rows.items() if r["shown"])))
            print(Counter(r["mark"] for r in rows.values()))
            for field in ["expected","heading","cited","copied","moved","missing","unknown"]:
                print(field,*count(rows,field))
        print("additional", sum(r["mark"]=="C" for r in right.values()))


if __name__=="__main__":
    main()
