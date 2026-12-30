"""An independent test on two further groups of ACL Anthology collections.

Use the data/xml folder at the commit below. Only --fetch uses the network.
Select before reading the PDFs. Keep files and any note text out of git.
"""
import argparse
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


SOURCES = {
    "2023.bionlp": ("2f175ed1a59941fd14814fdbd4da0dceeda73793f30a2780a263b0d98bb5e832", 2),
    "2023.iwslt": ("eb76a30901adff926b32475efdb056f2a4ea6a1ef8efec5fc7f398e4a52be963", 1),
    "2023.semeval": ("d8271bf71095007d11062d4c82c36468fb39a2b506703ef55559484f5aa907b8", 2),
    "2023.wmt": ("36b7925f2850519cf939a39436063c5ec6a9c550a87861e6339eb04d1a8a25c6", 2),
    "2024.bea": ("63524072bc36e248a3095ed196fbf680dc952e133982ad1b1fda4f09f16a6522", 2),
    "2024.iwslt": ("8088df67714c4a85116aab6f77a658b6260434071840d2f4d5471f93a0699cac", 1),
    "2024.semeval": ("9e8f0a54ab52d1969be593eb7ee09de1bddac91987372f69aab1807d3050400d", 2),
    "2024.wmt": ("35918f3c162779aa7faae9db88579094709a056171aaa0dc6d442c1dc36907af", 6),
    "2025.bionlp": ("887e8e7063bf9cc3cd2e6b2cd6e00f3b35d7a49726918e26bc4099099aa73b8b", 4),
    "2025.inlg": ("fe567996014b19330f627569a2b781e3606b69cfd1611547bea80a7c8ac0b577", 2),
    "2025.semeval": ("ba18a59ee68cd002ea614d8205cf4102d31273b8a6dcbdcf9818d0bdda7bb041", 3),
    "2026.acl": ("9d1a45178bbe78e1ecf0448dea4c72bdc6b8fecdc09b19bad042c8270138cd8a", 40),
    "2026.eacl": ("b53d76ef64cd2a4b28724145bbaee106fa320daccdaceb7263c591f6c3c0f7ad", 13),
    "2026.emnlp": ("ed53844b5abe6f39c06c8bff70a359696091623e0b9a208000a3baa5ec3f5002", 34),
    "2026.findings": ("8630fb04d9405f660399d28ad0243b3d45864c526d0d9e8b302f0ab9fe3b806e", 50),
    "2026.lrec": ("803a677804fe8987d73cd13415bc4ad413c81f20d7d5550876f4db421256c61d", 5),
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
    assert len(cases) == 169
    ordered = sorted(cases, key=lambda k: sha(("folio-parallel/" + k).encode()))
    small = [k for k in ordered if not k.startswith("2026.")]
    recent = [k for k in ordered if k.startswith("2026.")][:72]
    assert len(small) == 27 and len(recent) == 72
    choices = {f"fw{i:02}": cases[k] for i, k in enumerate(small + recent, 1)}
    files = ("folio_parallel.py", "folio_holdout.py", "folio_supplement.py",
             "acl_stage.py", "gold.py", "grade.py", "match.mjs", "folio-reader-lock.json")
    stamp = pin(OUT / "plan.json", dict(
        choices=choices, collections=SOURCES, commit=COMMIT,
        readers={"desk": "1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1",
                 "exploratory": "d1774fed4b4b3236d4434b402f3ef2818e169361849a050c623e48c1154835a3"},
        inputs={k: sha((HERE / k).read_bytes()) for k in files},
        policy="Use every eligible correction from the specified 2023-25 workshop collections, "
               "then the first 72 by seeded hash from the five 2026 collections. Compare separately. "
               "No substitution, no withdrawn or retracted papers. Keep failed and uncertain items. "
               "Evaluate identical v1 and v2 PDFs in both frozen builds and Gamma. Check both "
               "automatic and all-first output by reopening the exported PDFs. A later build "
               "cannot retrospectively claim an independent test on this arm."))
    print("Parallel", len(choices), stamp, flush=True)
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
