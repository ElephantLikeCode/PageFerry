"""Independent time transfer. Take every distinct corrected v1/v2 in two
previously unused Findings years. Use the local XML from ACL Anthology
commit e338cafdb85b80593a280a03b1a7ad5ba6a8764d, data/xml/. Only --fetch
reads the network. No publication of input files or annotation text.
"""
import argparse
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


SOURCES = {
    "2023.findings": ("5232c1200a60066a0bdbaa043420ef3ca85ce77b80fe9536d8c96694c20c63a9", 36),
    "2025.findings": ("1604dcac884ca63b3a2bf3f4ad876630c0157468490904d15d14aebc31c76aec", 55),
}


def select(folder):
    papers = {}
    for collection, (digest, expected) in SOURCES.items():
        raw = (folder / (collection + ".xml")).read_bytes()
        assert sha(raw) == digest
        start = len(papers)
        for volume in ElementTree.fromstring(raw).findall("volume"):
            name = volume.get("id")
            assert re.fullmatch(r"[a-z0-9-]+", name)
            for paper in volume.findall("paper"):
                n = int(paper.get("id"))
                if not n or paper.find("retraction") is not None or paper.find("withdrawal") is not None:
                    continue
                revisions = {int(x.get("id")): x.get("hash") for x in paper.findall("revision")}
                if not revisions.get(1) or not revisions.get(2) or revisions[1] == revisions[2]:
                    continue
                assert re.fullmatch("[0-9a-f]{16}", revisions[1] + revisions[2])
                article = f"{collection}-{name}.{n}"
                assert article not in papers
                papers[article] = dict(article=article, checks=[revisions[1], revisions[2]])
        assert len(papers) - start == expected
    keys = sorted(papers, key=lambda a: (a[:4], sha(("folio-findings/" + a).encode())))
    choices = {f"fr{i:02}": papers[key] for i, key in enumerate(keys, 1)}
    assert len(choices) == 91
    files = ("folio_findings.py", "folio_holdout.py", "folio_supplement.py",
             "acl_stage.py", "gold.py", "grade.py", "match.mjs", "folio-proof-lock.json")
    assert sha((HERE / "folio-proof-lock.json").read_bytes()) == (
        "e45185992816ec1f3def86555653ae106261419208d53a407e6074c19658fcce")
    stamp = pin(OUT / "plan.json", dict(
        choices=choices, collections=SOURCES,
        commit="e338cafdb85b80593a280a03b1a7ad5ba6a8764d",
        inputs={name: sha((HERE / name).read_bytes()) for name in files},
        policy="Separate follow-up after freezing the reader. All corrected v1/v2 pairs "
               "in these two years, without replacement. Check both CRCs and apply "
               "the same transfer limits per year. Score on printed and joined text "
               "by reopening the output and comparing ordered glyphs on the right page. "
               "Keep editorial and unresolved marks separate. Compare prior and new readers "
               "with Gamma PDF on the same inputs. Retain losses and failures."))
    print("Findings", len(choices), "pairs", stamp, flush=True)
    return choices


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="data/xml from the pinned ACL Anthology checkout")
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--prepare", action="store_true")
    args = parser.parse_args()
    sample = select(args.folder)
    if args.fetch:
        for name in SOURCES:
            fetch({k: item for k, item in sample.items() if item["article"].startswith(name + "-")})
    if args.prepare:
        from folio_supplement import Pagewise, st
        st.Index = Pagewise
        prepare(sample)
