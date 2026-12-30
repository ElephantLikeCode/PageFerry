"""Independent eLife follow-up after the first 72 revision pairs.

Run with a new PF_LAB. The paper list is fixed before reading either PDF.
Keep failed downloads in the list. Only --fetch uses the network.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import re

from folio_holdout import HERE, OUT, pin, prepare, sha
from folio_journals import API, MAX, TREE, fetch


def selection(tree):
    data = json.loads(tree.read_bytes())
    assert data["sha"] == TREE and not data["truncated"]
    groups = defaultdict(dict)
    for item in data["tree"]:
        match = re.fullmatch(r"data/([0-9]{4,6})/v([12])/\1-v\2\.pdf", item["path"])
        if match and item["type"] == "blob":
            assert match[2] not in groups[match[1]]
            assert re.fullmatch(r"[a-f0-9]{40}", item["sha"])
            groups[match[1]][match[2]] = [item["sha"], item["size"]]
    pairs = {k: v for k, v in groups.items() if len(v) == 2}
    pool = [k for k, v in pairs.items() if v["1"][0] != v["2"][0]
            and all(120_000 <= size <= MAX for _, size in v.values())]
    assert len(pairs) == 3438 and len(pool) >= 144
    ordered = sorted(pool, key=lambda k: sha(("folio-journal-1/" + k).encode()))
    assert len({blob for k in ordered[:144] for blob, _ in pairs[k].values()}) == 288
    choices = {f"fq{i:02d}": dict(article=k, blobs=pairs[k])
               for i, k in enumerate(ordered[72:144], 1)}
    files = ("folio_referees.py", "folio_journals.py", "folio_holdout.py",
             "folio_crossfield.py", "folio_supplement.py", "acl_stage.py",
             "grade.py", "gold.py", "match.mjs")
    stamp = pin(OUT / "plan.json", dict(source=API, arm="referees", choices=choices,
        population=len(pool), paired=len(pairs), inputs={f: sha((HERE / f).read_bytes()) for f in files},
        policy="Next 72 distinct eLife papers in the same order. No replacements. "
               "Store downloads before reading. Freeze candidates before forming targets. "
               "Keep automatic, first suggestion and fully accepted exports separate. "
               "Count same-page review offers separately from decisions. "
               "Use independent page and ordered glyph checks, and report edited and unknown marks."))
    print("eLife", len(choices), "pairs", stamp, flush=True)
    return choices


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tree", type=Path, help=API)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--prepare", action="store_true")
    args = parser.parse_args()
    sample = selection(args.tree)
    if args.fetch:
        fetch(sample, 0)
    if args.prepare:
        from folio_supplement import Pagewise, st
        st.Index = Pagewise
        prepare(sample)
