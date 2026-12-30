"""Take two published editions from eLife's public enhanced-preprints-data.

Use an empty PF_LAB for each arm. No PDF text or identifiers go into
the public results. No network traffic unless --fetch is requested.
A SHA-1 here identifies a Git blob in the publisher's immutable source
tree. Local receipts and all inputs for the two readers use SHA-256.
"""
from collections import defaultdict
import argparse
import hashlib
import json
from pathlib import Path
import re
import time
import urllib.error
import urllib.request

from folio_holdout import HERE, OUT, prepare, pin, sha

REPO = "elifesciences/enhanced-preprints-data"
TREE = "c5aa1efd961dbcae6131caf9ab189ad664d12ef6"
API = f"https://api.github.com/repos/{REPO}/git/trees/{TREE}?recursive=1"
AGENT = "PageFerry-open-paper-evaluation/1.0"
MAX = 5_000_000


def selection(tree, arm):
    assert arm in ("explore", "test")
    manifest = json.loads(tree.read_bytes())
    assert not manifest["truncated"] and manifest["sha"] == TREE
    groups = defaultdict(dict)
    for item in manifest["tree"]:
        m = re.fullmatch(r"data/([0-9]{4,6})/v([12])/\1-v\2\.pdf", item["path"])
        if m and item["type"] == "blob":
            assert m[2] not in groups[m[1]]
            assert re.fullmatch("[0-9a-f]{40}", item["sha"])
            groups[m[1]][m[2]] = [item["sha"], item["size"]]
    paired = {k: x for k, x in groups.items() if len(x) == 2}
    pool = [k for k, x in paired.items() if x["1"][0] != x["2"][0] and
            all(120_000 <= size <= MAX for _, size in x.values())]
    assert len(paired) == 3438 and len(pool) >= 72
    ranked = sorted(pool, key=lambda k: sha(("folio-journal-1/" + k).encode()))
    picks = ranked[:72]
    assert len({h for k in picks for h, size in paired[k].values()}) == 144
    use = picks[:24] if arm == "explore" else picks[24:]
    prefix = "fn" if arm == "explore" else "fo"
    choices = {f"{prefix}{i:02d}": dict(article=k, blobs=paired[k]) for i, k in enumerate(use, 1)}
    files = ("folio_journals.py", "folio_holdout.py", "folio_crossfield.py", "folio_supplement.py",
             "acl_stage.py", "grade.py", "gold.py", "match.mjs")
    digest = pin(OUT/"plan.json", dict(
        source=API, arm=arm, choices=choices, population=len(pool), paired=len(paired),
        inputs={f: sha((HERE/f).read_bytes()) for f in files},
        policy="24 development pairs and 48 previously unused pairs, no substitutions. "
               "Use only public version 1 and 2 PDFs. Do not inspect the test arm before "
               "freezing the follow-up reader. Keep this publisher separate from the ACL "
               "and arXivEdits results. Report missing papers, placed and deferred items, "
               "and coverage errors. Separate the counts for modified and unlabeled passages."))
    print("Sources", len(paired), len(pool), "registered", len(use), digest, flush=True)
    return choices


def fetch(choices, limit):
    seen = 0
    for key, choice in choices.items():
        receipt = OUT/"exceptions"/(key+".json")
        if receipt.exists():
            continue
        if limit and seen >= limit:
            break
        seen += 1
        for i, (blob, size) in sorted(choice["blobs"].items()):
            pdf = OUT/"download"/key/("v"+i+".pdf")
            pdf.parent.mkdir(parents=True, exist_ok=True)
            number = choice["article"]
            name = f"data/{number}/v{i}/{number}-v{i}.pdf"
            url = f"https://raw.githubusercontent.com/{REPO}/{TREE}/{name}"
            if pdf.is_file():
                buf = pdf.read_bytes()
            else:
                time.sleep(5)
                request = urllib.request.Request(url, headers={"User-Agent": AGENT})
                try:
                    with urllib.request.urlopen(request, timeout=80) as r:
                        assert r.status == 200 and r.geturl() == url
                        buf = r.read(size+1)
                except urllib.error.HTTPError as exc:
                    print(key, i, "HTTP", exc.code, exc.headers.get("Retry-After"), flush=True)
                    if exc.code not in (404, 410):
                        raise
                    pin(receipt, dict(status="http"+str(exc.code), edition=int(i)))
                    break
            assert len(buf) == size and buf.startswith(b"%PDF-")
            assert hashlib.sha1(f"blob {size}\0".encode()+buf).hexdigest() == blob
            digest = pin(pdf, buf)
            pin(pdf.with_suffix(".json"), dict(sha256=digest, git=blob, bytes=size))
            print(key, i, "verified", size, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tree", type=Path, help="JSON Git tree from " + API)
    parser.add_argument("arm", choices=["explore", "test"])
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--limit", type=int, default=0, help="Limit downloads to the first N registered pairs")
    parser.add_argument("--prepare", action="store_true")
    args = parser.parse_args()
    assert args.limit >= 0 and not (args.limit and args.prepare)
    sample = selection(args.tree, args.arm)
    if args.fetch:
        fetch(sample, args.limit)
    if args.prepare:
        from folio_supplement import Pagewise, st
        st.Index = Pagewise
        prepare(sample)
