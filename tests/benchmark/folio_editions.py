"""An independent test on twelve previously unused ACL Anthology collections.

Use the data/xml folder at the commit below. Only --fetch uses the network.
Select before reading the PDFs. Keep files and any note text out of git.
"""
import argparse
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


SOURCES = {
    "2020.acl": ("ce0c3717d333f04356f2df0457cd1ebef664f6aa108431d564029e8f318f22c1", 16),
    "2020.emnlp": ("ef93072ddaec26a30e43741ba7aa44f16bf74e44f0ef352a159aea40152f0570", 13),
    "2020.findings": ("c8d07e1e7fc39c41f1722c52fcaca2c6a4d0a3f3c4d9cbcba34966349f048dc9", 4),
    "2020.coling": ("c5ba20933d7fc7949d8e7020a2e6365fa7c22b5fda0fc52170b2c09de0996682", 3),
    "2021.findings": ("d443e6a6ed1dfd9904eab11950f5a65ed2d0627696f82fd064f53747b0f2d97b", 14),
    "2021.naacl": ("2f1696d9cc4aec628804c19dd550861e257dee94725b93272068a66db44ef7f1", 7),
    "2022.coling": ("67303e2020d8acc6164258fda8fd0e3d5e98fa05325cea137e92adb489f7c479", 8),
    "2022.lrec": ("ece7d1daa2092a6bde315e767ef616898a3ea4fd3e62857b2794fa49bbcf471a", 4),
    "2023.inlg": ("3dd39c9d1c1b8ef983dde8b6fb69c8cb7cd50d89ffbe6b5ed6d89de2a360aa56", 2),
    "2024.lrec": ("2f103a1551a599923b95e5734c8dc7c9c809696998cf64873adff5ff54f1ba49", 23),
    "2025.iwslt": ("610d00a2117f583b9aff0ad180ef835d7352438e7c98a10c8b54b4562a463ac1", 1),
    "2025.wmt": ("9f88c8e788e91867e0d50694fcc0cb5869452f101e30fcc787d503172186b02e", 3),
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
    ordered = sorted(cases, key=lambda k: sha(("folio-editions/" + k).encode()))
    choices = {f"fu{i:02}": cases[k] for i, k in enumerate(ordered, 1)}
    files = ("folio_editions.py", "folio_holdout.py", "folio_supplement.py",
             "acl_stage.py", "gold.py", "grade.py", "match.mjs", "folio-margin-lock.json")
    stamp = pin(OUT / "plan.json", dict(
        choices=choices, collections=SOURCES, commit=COMMIT,
        inputs={k: sha((HERE / k).read_bytes()) for k in files},
        policy="All corrected v1 and v2 pairs in these twelve collections. Keep original CRCs, "
               "date and size restrictions. No substitution. Freeze candidate before preparing "
               "any marks. Compare the automatic result and acceptance of first choices on "
               "the same inputs with the previous reader and Gamma PDF. Retain failed runs, "
               "edits and unknowns. Reopen PDF files and check the page and ordered glyphs."))
    print("Editions", len(choices), stamp, flush=True)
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
