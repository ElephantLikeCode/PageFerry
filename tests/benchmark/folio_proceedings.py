"""An out-of-time test on eight previously unused ACL Anthology collections.

Use the data/xml folder at the commit below. Only --fetch uses the network.
Select before reading the PDFs. Keep files and any note text out of git.
"""
import argparse
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


SOURCES = {
    "2021.acl": ("68f25523b386fe365a269c3c09e5537bdbe07f904fa3546d9e5246ed846827bd", 14),
    "2021.emnlp": ("0da433f1c85bf88b2ad807ede0d0278d4e18c0d2e788355cbe1f7aba17a6f03d", 18),
    "2022.acl": ("35f386c35fee20197e5b18e21d6a88f90b09bd2c43b4f77a1b9f7b9282e1e4ef", 23),
    "2022.emnlp": ("2a60bf2cf19f99f093da2e2b80c7fedde8761879d399eeafd875273d0601916d", 12),
    "2022.findings": ("37d93c4f920882406d242ffcd7f21bbcd653782915e40d4968d2fde13409a5c6", 10),
    "2022.naacl": ("9b78c7b1042a3e12c18c440039765ca39f408f9839ae67fb02da4dd87096ddec", 3),
    "2023.eacl": ("c5d27a29b22a208e584bdb6b8aa0f4a35a309034b755a5fbbce513d9c5f4b965", 7),
    "2024.eacl": ("1a2bc47616fd6e1ea85dde00c0974398b84acaefcdc0a464057ba67b73472caf", 11),
}
COMMIT = "e338cafdb85b80593a280a03b1a7ad5ba6a8764d"


def select(folder):
    cases = {}
    for name, (digest, count) in SOURCES.items():
        buf = (folder / (name + ".xml")).read_bytes()
        assert sha(buf) == digest
        start = len(cases)
        for volume in ElementTree.fromstring(buf).findall("volume"):
            label = volume.get("id")
            assert re.fullmatch("[a-z0-9-]+", label)
            for p in volume.findall("paper"):
                n = int(p.get("id"))
                if not n or any(p.find(k) is not None for k in ("retraction", "withdrawal")):
                    continue
                crc = {int(x.get("id")): x.get("hash") for x in p.findall("revision")}
                if not (crc.get(1) and crc.get(2)) or crc[1] == crc[2]:
                    continue
                assert re.fullmatch("[0-9a-f]{16}", crc[1] + crc[2])
                key = f"{name}-{label}.{n}"
                assert key not in cases
                cases[key] = dict(article=key, checks=[crc[1], crc[2]])
        assert len(cases) == start + count
    assert len(cases) == 98
    ordered = sorted(cases, key=lambda k: sha(("folio-proceedings/" + k).encode()))
    choices = {f"fs{i:02}": cases[k] for i, k in enumerate(ordered, 1)}
    files = ("folio_proceedings.py", "folio_holdout.py", "folio_supplement.py",
             "acl_stage.py", "gold.py", "grade.py", "match.mjs", "folio-quotation-lock.json")
    stamp = pin(OUT / "plan.json", dict(
        choices=choices, collections=SOURCES, commit=COMMIT,
        inputs={k: sha((HERE / k).read_bytes()) for k in files},
        policy="All corrected v1 and v2 pairs in these eight collections. Keep original CRCs, "
               "date and size restrictions. No substitution. Freeze candidate before preparing "
               "any marks. Compare the automatic result and acceptance of first choices on "
               "the same inputs with the previous reader and Gamma PDF. Retain failed runs, "
               "edits and unknowns. Reopen PDF files and check the page and ordered glyphs."))
    print("Proceedings", len(choices), stamp, flush=True)
    return choices


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="data/xml folder")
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
