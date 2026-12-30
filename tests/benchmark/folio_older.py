"""A time-shifted cohort, including corrected CCL publications.
Use a fresh, private PF_LAB. Selection is offline by default.
"""
import json
from pathlib import Path
import re
import sys
from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


def select():
    index = json.loads((HERE / "folio-older.json").read_bytes())
    assert index["commit"] == "e338cafdb85b80593a280a03b1a7ad5ba6a8764d"
    choices = {}
    seen = set()
    for volume in index["collections"]:
        collection = volume["id"]
        series = collection + "-" + volume["volume"]
        if "--xml" in sys.argv:
            from acl_fetch import confirm
            source = Path(sys.argv[sys.argv.index("--xml")+1])
            confirm(source / "data" / "xml" / (collection + ".xml"), volume)
        assert re.fullmatch(r"(?:202[0-3]\.ccl-[12]|2023\.(?:acl-[a-z]+|emnlp-main))", series)
        assert re.fullmatch(r"[0-9a-f]{40}", volume["blob"])
        for record, first, last in sorted(volume["rows"]):
            assert type(record) is int and 1 <= record < 1000000
            assert first != last and re.fullmatch(r"[a-f0-9]{16}", first + last)
            name = f"{series}.{record}"
            assert name not in seen
            seen.add(name)
            choices[f"fk{len(choices)+1:02d}"] = dict(article=name, checks=[first, last])
    assert len(choices) == 57 and sum(".ccl-" in x for x in seen) == 5
    files = ("folio_older.py", "folio-older.json", "folio_holdout.py", "acl_stage.py",
             "folio_supplement.py", "gold.py", "grade.py", "match.mjs")
    stamp = pin(OUT / "plan.json", {
        "choices": choices, "input": {name: sha((HERE/name).read_bytes()) for name in files},
        "reference": "bdfd5b9145fdc07a8000ff009d6968853840f9f313a22c5ae54fe7e2ad150762",
        "policy": "All indexed v1/v2 pairs, no replacement. Pagewise extraction for all. "
                  "Record missing or rejected inputs. Freeze the review experiment before "
                  "preparing annotations. Automatic, review suggestions and actual exports "
                  "must be counted separately. Report regressions and false approvals. "
                  "Keep CCL identifiable as a publication venue, not a language label."
    })
    print("Selected", len(choices), stamp, flush=True)
    return choices


if __name__ == "__main__":
    selected = select()
    if "--fetch" in sys.argv:
        fetch(selected)
    if "--prepare" in sys.argv:
        from folio_supplement import Pagewise, st
        st.Index = Pagewise
        prepare(selected)
