"""Register two independent comparisons after freezing both matchers.

The default operation is offline. Pass --fetch explicitly for bounded,
spaced downloads from public repositories. Do not replace a missing pair.
"""
import argparse
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_counterset import READER, TREE, inventory, sample
from folio_holdout import OUT, fetch as proceedings, pin, sha
from folio_journals import fetch as journal

ENGINE = "1552311fea6d0057ee12c8472fd0891164e6e1c76de893b7056aeed3d4f1f190"
PAPERS = {
    "2025.acl": "681386f0594544596eef25bcc549ee688b16e7a4ee8451d41e85b7b84aa1c777",
    "2025.emnlp": "904822436345f986bd7390bd6bdcbb68d7bf49a3442628d6c9b85f882e22127b",
    "2025.coling": "419099138cf0d2f62e54284040042ea8adcc4754cccee215519137e83488e83d",
    "2025.naacl": "8182685b264688aa110855b004a49cdd211cf1ce50bf2551dd3486e1b730ef53",
}
RULES = (
    "Fixed public revisions without replacement. Separate ordinary and isolated-word selections. "
    "Read back page and exact glyph coverage, misplaced and withheld notes. Separate unscored notes "
    "and exclusions. Compare both automatic modes with first suggestions and Gamma PDF default and "
    "non-alert subsets. Count changes by article and keep semantic warnings distinct from text scores. "
    "Check transitions from reports to responses using a separate physical outline. Audit newly "
    "written and newly held cases. The review guard may withdraw literal matches. Report them and "
    "all missed cross-section moves. Any new known wrong placement, automatically transferred "
    "exclusion or changed common geometry requires investigation before release. Independently "
    "reopen all isolated-word copies in PDFium. A wrong placement in synthetic controls blocks release."
)


def manuscripts(tree):
    _, versions, used, past = inventory(tree)
    sample(versions, used, past, "folio-leaves-v1", "fl")
    sample(versions, used, past, "folio-dialogue-1", "gd")
    assert len(used) == 463 and len(past) == 926
    items = sample(versions, used, past, "folio-reading-room-v1", "gl")
    assert len(used) == 535 and len(past) == 1070
    return dict(choices=items, journal=TREE, readers=[READER, ENGINE], policy=RULES,
                design="72 unseen articles, 24 each for v1-v3, v2-v3 and v1-v2")


def meetings(xml):
    """Disjoint from the four main/long volumes already measured."""
    rows = {}
    for issue, checksum in PAPERS.items():
        data = (xml / (issue + ".xml")).read_bytes()
        assert sha(data) == checksum
        for volume in ElementTree.fromstring(data).findall("volume"):
            name = issue + "-" + volume.get("id")
            if name in ("2025.acl-long", "2025.emnlp-main", "2025.naacl-long", "2025.coling-main"):
                continue
            for paper in volume.findall("paper"):
                key = name + "." + paper.get("id")
                if (not int(paper.get("id")) or paper.find("retraction") is not None or
                        paper.find("withdrawal") is not None):
                    continue
                versions = {v.get("id"): v.get("hash") for v in paper.findall("revision")}
                a, b = versions.get("1"), versions.get("2")
                if a and b and a != b:
                    assert re.fullmatch(r"2025\.[a-z]+-[a-z]+\.[0-9]{1,4}", key)
                    assert key not in rows and re.fullmatch("[0-9a-f]{16}", a+b)
                    rows[key] = [a, b]
    assert len(rows) == 20
    items = {f"gx{i:02d}": dict(article=k, checks=rows[k])
             for i, k in enumerate(sorted(rows), 1)}
    return dict(choices=items, sources=PAPERS, readers=[READER, ENGINE], policy=RULES,
                design="All eligible v1-v2 pairs from the nine other volumes with revisions")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("group", choices=["journal", "meetings"])
    parser.add_argument("index", type=Path)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    assert __debug__ and OUT != Path.cwd()
    plan = manuscripts(args.index) if args.group == "journal" else meetings(args.index)
    sig = pin(OUT / "plan.json", plan)
    print(args.group, sig, len(plan["choices"]), flush=True)
    if sig != {"journal": "5e737edd3c88d930bf257781a622b53f2e97aacb61bbca9f7978d39c25e580d0", "meetings": "958ce732da2ebeec122dc7bab1dddaa752b13c0ba22c54a5495e89281d2569bf"}[args.group]:
        raise ValueError("Unexpected source catalogue or reader")
    if args.fetch:
        if args.group == "journal":
            journal(plan["choices"], 0)
        else:
            proceedings(plan["choices"])


if __name__ == "__main__":
    main()
