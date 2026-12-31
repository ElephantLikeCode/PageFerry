"""Fix a second, disjoint set of publisher files for the chapter check.

The sample is committed separately from the app so that every download
can be checked before the selection code opens its first PDF. No labels,
article identifiers or XML are provided to the reader.
"""
from pathlib import Path
import argparse
import json
import re

from folio_holdout import OUT, HERE, pin
from folio_roleset import XML_REV, XML_TREE, READING, get_xml, download_pdfs
from folio_counterset import inventory, sample, TREE
from folio_holdout import sha

SEED = "pageferry-chapter-reread-v1"
PLAN = "4c7d0112199e1e7c16c2b39e2be68d60b6ef839d94f374bc23a4eeeb4e28ff87"
RULES = (
    "Hold out all 679 previous article IDs and 1358 PDF blobs. Freeze the next 72 pairs "
    "without replacements. Retain the earlier six role strata and selection code. "
    "Use independently located PDF and XML occurrences, at most two non-overlapping "
    "highlights per paper and stratum. Report empty cases, missing files and exclusions. "
    "Primary: count exact surviving highlights and errors by printed role after using "
    "only the optional group offered by the new reader, compared to its own default. "
    "Check the file after download. Count opposite-role, other, duplicated and absent "
    "placements separately. Compare the prior reader, the amended automatic mode, the "
    "group action and local Gamma PDF 0.5.7. The group action simulates a reader who "
    "explicitly requests to keep the source section. Report clicks by document, not "
    "claimed time savings. No spelling or intent inferred from a different passage. "
    "Do not use this study to tune either of the tested implementations or replace "
    "the previously published results."
)


def choices(pdf_tree):
    _,versions,used,past = inventory(pdf_tree)
    for seed,tag in [("folio-leaves-v1","fl"), ("folio-dialogue-1","gd"),
                     ("folio-reading-room-v1","gl"), ("folio-line-preservation-v1","gu"),
                     ("pageferry-quoted-review-v1","hr")]:
        sample(versions,used,past,seed,tag)
    assert (len(used),len(past)) == (679,1358)
    # There are too few remaining distinct third editions to form three
    # equal groups. Set the strata before seeing the contents of any file.
    result = {}
    for a,b,n in [("1","3",12),("2","3",12),("1","2",48)]:
        eligible = [
            k for k,v in versions.items() if k not in used and a in v and b in v
            and v[a][0]!=v[b][0]
            and all(v[i][0] not in past and 120000<=v[i][1]<=5000000 for i in (a,b))
        ]
        keys=sorted(eligible,key=lambda k: sha((SEED+"/"+k).encode()))[:n]
        assert len(keys)==n
        for article in keys:
            blobs={i:versions[article][i] for i in (a,b)}
            result[f"jc{len(result)+1:02}"]=dict(article=article,blobs=blobs)
            used.add(article)
            past.update(v[0] for v in blobs.values())
    assert (len(result),len(used),len(past))==(72,751,1502)
    return result


def draw(pdf_tree, xml_tree):
    papers = choices(pdf_tree)
    doc = json.loads(xml_tree.read_bytes())
    assert doc["sha"] == XML_TREE and not doc["truncated"]
    files = {row["path"]: row for row in doc["tree"]}
    for item in papers.values():
        article = item["article"]
        assert re.fullmatch(r"[0-9]{4,7}", article)
        item["xml"] = {}
        for v in item["blobs"]:
            row = files[f"elife-preprint-{article}-v{v}.xml"]
            assert row["type"] == "blob" and 0 < row["size"] <= 400000
            assert re.fullmatch("[0-9a-f]{40}", row["sha"])
            item["xml"][v] = (row["sha"], row["size"])
    sources = ("folio_rolecases.py", "folio_xmlwindow.py", "gold.py")
    return dict(
        format="pageferry-chapters-1", policy=RULES, seed=SEED, previous=READING,
        journal=TREE, xml=XML_REV, xml_tree=XML_TREE, choices=papers,
        scripts={p: sha((HERE/p).read_bytes()) for p in sources},
        layout=sha((HERE.parent/"shuffle.py").read_bytes()),
    )


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pdf_tree", type=Path)
    cli.add_argument("xml_tree", type=Path)
    cli.add_argument("--fetch", choices=("pdfs", "xml"))
    args = cli.parse_args()
    assert __debug__ and not OUT.is_relative_to(HERE.parents[1])
    table = draw(args.pdf_tree, args.xml_tree)
    digest = pin(OUT/"plan.json", table)
    print("Registration", digest, flush=True)
    assert digest == PLAN
    if args.fetch == "pdfs":
        download_pdfs(table["choices"], None)
    if args.fetch == "xml":
        get_xml(table["choices"])


if __name__ == "__main__":
    main()
