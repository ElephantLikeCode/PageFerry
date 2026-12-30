"""All remaining eLife papers with eligible first and fourth editions.

Use a new PF_LAB. Supply the publisher's immutable tree response. Keep
all PDFs in that local workspace. Only --fetch contacts the publisher.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import re
import sys

from folio_holdout import HERE, OUT, pin, sha
from folio_journals import API, MAX, TREE, fetch

CURRENT = "1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1"
EXPLORATORY = "d6a463ad0e9e048264bb286fd214d0d2db00e11b056267882687955611276dac"


def selection(tree):
    source = json.loads(tree.read_bytes())
    assert source["sha"] == TREE and not source["truncated"]
    versions = defaultdict(dict)
    for f in source["tree"]:
        m = re.fullmatch(r"data/([0-9]{4,6})/v([1234])/\1-v\2\.pdf", f["path"])
        if not m or f["type"] != "blob":
            continue
        assert m[2] not in versions[m[1]]
        assert re.fullmatch(r"[0-9a-f]{40}", f["sha"])
        versions[m[1]][m[2]] = [f["sha"], f["size"]]

    def eligible(end):
        return [key for key, editions in versions.items()
                if "1" in editions and end in editions
                and editions["1"][0] != editions[end][0]
                and all(120_000 <= editions[i][1] <= MAX for i in ("1", end))]

    # Exclude every earlier eLife article by ID and both earlier blobs.
    earlier = sorted(eligible("2"), key=lambda k: sha(("folio-journal-1/" + k).encode()))[:204]
    past = {versions[k][i][0] for k in earlier for i in ("1", "2")}
    assert len(past) == 408
    pool = [k for k in eligible("3") if k not in earlier and
            all(versions[k][i][0] not in past for i in ("1", "3"))]
    assert len(pool) == 348
    chosen = sorted(pool, key=lambda k: sha(("pageferry-distance-1/" + k).encode()))[:48]
    assert len({versions[k][i][0] for k in chosen for i in ("1", "3")}) == 96
    used = set(earlier + chosen)
    assert len(used) == 252
    past.update(versions[k][i][0] for k in chosen for i in ("1", "3"))
    remaining = sorted(k for k in eligible("4") if k not in used and
                       all(versions[k][i][0] not in past for i in ("1", "4")))
    assert len(remaining) == 19
    assert len({versions[k][i][0] for k in remaining for i in ("1", "4")}) == 38
    choices = {f"fx{n:02d}": dict(article=k, blobs={i: versions[k][i] for i in ("1", "4")})
               for n, k in enumerate(remaining, 1)}
    inputs = ("folio_later.py", "folio_distance.py", "folio_journals.py", "folio_holdout.py",
              "folio_supplement.py", "acl_stage.py", "grade.py", "gold.py", "match.mjs")
    print("plan", pin(OUT / "plan.json", dict(
        source=API, earlier=len(used), choices=choices,
        inputs={name: sha((HERE / name).read_bytes()) for name in inputs},
        readers=dict(desk=CURRENT, exploratory=EXPLORATORY),
        policy="Every eligible first to fourth pair, without substitution. Keep failures. "
               "Compare the frozen public reader, an exploratory context check and Gamma. "
               "Reopen both automatic and all-first outputs. Separate edited and unknown items. "
               "This is a small sample of unusually long revision histories.")))
    return choices


def prepare(choices):
    sys.path.insert(0, str(HERE.parent))
    import acl_fetch
    acl_fetch.base = OUT
    from folio_supplement import Pagewise, st
    st.Index = Pagewise
    assert st.fitz.VersionBind == "1.26.5"
    for k in choices:
        paths = [OUT / "download" / k / f"v{i}.pdf" for i in (1, 4)]
        f = OUT / "prepared" / (k + ".json")
        if f.exists():
            continue
        if not all(p.is_file() for p in paths):
            assert (OUT / "exceptions" / (k + ".json")).is_file()
            result = {"status": "missing"}
        else:
            for name, p in zip(("1", "4"), paths):
                msg = json.loads(p.with_suffix(".json").read_bytes())
                assert msg["sha256"] == sha(p.read_bytes())
                assert [msg["git"], msg["bytes"]] == choices[k]["blobs"][name]
            result = st.prepare(k, paths)
        pin(f, result)
        print(k, result["status"], result.get("n", 0), flush=True)
        st.fitz.TOOLS.store_shrink(100)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tree", type=Path, help=API)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--prepare", action="store_true")
    args = parser.parse_args()
    paper_list = selection(args.tree)
    if args.fetch:
        fetch(paper_list, 0)
    if args.prepare:
        prepare(paper_list)
