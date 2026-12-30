"""A separate study of single-word reflow in published editions.

Use an empty PF_LAB outside the checkout, the frozen ACL XML files and
the eLife publisher tree. Only --fetch contacts the public repositories.
No PDF, quotation or personal note is part of the published results.
"""
from collections import defaultdict
import argparse
import json
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_holdout import OUT, pin, sha, fetch as fetch_acl
from folio_journals import MAX, TREE, fetch as fetch_journals

ADDITIONAL = {
    "2021.eacl": ("470ab972cc0f52e4f93340244bf8f9711f049ad2020e4e5218bb4b78c696f80e", 7),
    "2022.aacl": ("5e51edca335534aa8d101d73a2dab3d73d7070c333f3bb2a93a5398cdb8acf80", 1),
    "2022.semeval": ("afeaa1873c61fb51da34ae5e82403f340ce22ae2e88afd8fe5ead374087a7074", 1),
    "2025.ijcnlp": ("3609f09468af4df9835e037d404411ce21c1e36e2ecc0a17f70722a2ee5c8313", 3),
}
BASELINE = "1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1"
EXTENSION = "d012c98852ae16afe781106c77ad2a5c280904d11bf92d14d9b4b073a7281e05"


def conferences(folder):
    items = {}
    for volume, (stamp, count) in ADDITIONAL.items():
        xml = (folder / (volume + ".xml")).read_bytes()
        assert sha(xml) == stamp
        n = len(items)
        for series in ElementTree.fromstring(xml).findall("volume"):
            part = series.get("id")
            assert re.fullmatch("[a-z0-9-]+", part)
            for paper in series.findall("paper"):
                i = int(paper.get("id"))
                if not i or any(paper.find(k) is not None for k in ("withdrawal", "retraction")):
                    continue
                ids = {int(v.get("id")): v.get("hash") for v in paper.findall("revision")}
                if not ids.get(1) or not ids.get(2) or ids[1] == ids[2]:
                    continue
                assert re.fullmatch("[0-9a-f]{16}", ids[1]+ids[2])
                key = f"{volume}-{part}.{i}"
                assert key not in items
                items[key] = {"article": key, "checks": [ids[1], ids[2]]}
        assert len(items) - n == count
    assert len(items) == 12
    return {f"fz{n:02}": items[k] for n, k in enumerate(sorted(items), 1)}


def inventory(tree):
    """Return selected papers and the exclusions for later, disjoint cohorts."""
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
    used.update(remaining)
    past.update(versions[k][i][0] for k in remaining for i in ("1", "4"))
    assert len(used) == 271 and len(past) == 542
    selected = {}
    for first, last in [("2", "3"), ("1", "2")]:
        options = [k for k, row in versions.items()
                   if k not in used and first in row and last in row
                   and row[first][0] != row[last][0]
                   and all(row[i][0] not in past and 120_000 <= row[i][1] <= MAX for i in (first, last))]
        ordered = sorted(options, key=lambda k: sha(("line-term-1/" + k).encode()))
        assert len(ordered) >= 24
        for k in ordered[:24]:
            edition = {i: versions[k][i] for i in (first, last)}
            selected[f"fz{len(selected)+13:02}"] = dict(article=k, blobs=edition)
            used.add(k)
            past.update(edition[i][0] for i in edition)
    assert len(used) == 319 and len(past) == 638
    return selected, versions, used, past


def journals(tree):
    selected, _, _, _ = inventory(tree)
    return selected


def choose(xml, tree):
    acl = conferences(xml)
    papers = journals(tree)
    plan = {
        "acl": "e338cafdb85b80593a280a03b1a7ad5ba6a8764d", "journal": TREE,
        "choices": {**acl, **papers}, "readers": [BASELINE, EXTENSION],
        "policy": "Use all 12 conference revisions and 24+24 new publisher pairs. "
                  "No substitutions. Pick isolated single terms via folio_linecases, selecting "
                  "up to 12 non-overlapping examples per kind, with no surrounding padding. "
                  "Compare the two frozen readers on actual exports and report missing, "
                  "off-target and exact by paper. Test ordinary samples separately.",
        "kinds": "MRADKS",
    }
    print("terms", pin(OUT / "plan.json", plan), len(acl), len(papers),
          "journal bytes", sum(size for item in papers.values() for _, size in item["blobs"].values()),
          flush=True)
    return acl, papers


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("xml", type=Path)
    parser.add_argument("tree", type=Path)
    parser.add_argument("--fetch", choices=["acl", "journal"])
    args = parser.parse_args()
    assert __debug__ and OUT != Path.cwd()
    a, b = choose(args.xml, args.tree)
    if args.fetch == "acl":
        fetch_acl(a)
    elif args.fetch == "journal":
        fetch_journals(b, 0)
