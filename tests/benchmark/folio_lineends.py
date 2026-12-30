"""Independent, enriched check on the unused 2026 corrections.
Use only the fixed XML directory. No PDF is downloaded unless --fetch is given.
"""
import argparse
from pathlib import Path
import re
from xml.etree import ElementTree

from folio_parallel import SOURCES, COMMIT
from folio_holdout import OUT, fetch, pin, sha


def choose(folder):
    items = {}
    for volume, (stamp, count) in SOURCES.items():
        if not volume.startswith("2026."):
            continue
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
    assert len(items) == 142
    ordered = sorted(items, key=lambda k: sha(("folio-parallel/" + k).encode()))
    # Do not replace the two oversized papers from the earlier set.
    chosen = {f"fy{i:02}": items[k] for i, k in enumerate(ordered[72:], 1)}
    assert len(chosen) == 70
    tag = pin(OUT / "plan.json", {
        "commit": COMMIT, "choices": chosen,
        "earlier": "b0fd0f4c2ab357d815e886108b64a588ac19bb0d61ccfbcd4bdddf0813a4e0e4",
        "readers": ["822bcbabbef3a3741eb79df8e181a845de78e90540922e590ceaaff3bdeb90f6",
                    "5cd8f63e93b11d34237ecd2e0dd2ca070584cf8ddcb95ebffcb91da3c33b9fc5"],
        "policy": "Enrich for genuine line ends. Separate moved hyphens, stable breaks and retained compounds. Do not pool this with the random sample. No replacements.",
    })
    print(len(chosen), tag, flush=True)
    return chosen


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("xml", type=Path)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    selected = choose(args.xml)
    if args.fetch:
        for name in SOURCES:
            if name.startswith("2026."):
                fetch({k: r for k, r in selected.items() if r["article"].startswith(name + "-")})
