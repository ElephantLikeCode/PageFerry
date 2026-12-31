"""Validate frozen arXiv edition pairs. This program never accesses the network.

Optionally stage a pre-existing, lawfully obtained collection of <id>v1.pdf
and <id>v2.pdf in a fresh PF_LAB. The public package contains no article files.
"""
import argparse
from hashlib import sha256
from pathlib import Path
import re
import zlib

from folio_termresults import ROOT, read, sha

REGISTRATIONS = {
    "sky": "da88d20cd2d4d9e43a346cc30140fd8a517675cc6b914c5d0926c0a84f909ae6",
    "shelf": "e4e37af9415e71b8fc596dbf7717914c4133a0baace52ac06a849a215f705c53",
}
EXCEPTIONS = {"sky": {"gs37": "http404"}, "shelf": {"gt44": "size", "gt33": "preflight"}}
PREFIX = {"sky": "gs", "shelf": "gt"}


def catalogue(group):
    path = ROOT / "docs/folio" / (group + "-plan.json")
    assert __debug__ and sha(path) == REGISTRATIONS[group]
    plan = read(path)
    assert list(plan["choices"]) == [f"{PREFIX[group]}{i:02}" for i in range(1, 49)]
    ids = set()
    for key, row in plan["choices"].items():
        code = row["article"]
        assert re.fullmatch(r"2[456](?:0[1-9]|1[0-2])\.\d{5}", code)
        assert code not in ids and len(row["hashes"]) == len(row["checks"]) == 2
        ids.add(code)
        for version, (stamp, checksum) in enumerate(zip(row["hashes"], row["checks"]), 1):
            if not stamp:
                assert not checksum
                assert (key == "gs37" and version == 2) or key == "gt44"
            else:
                assert re.fullmatch("[0-9a-f]{64}", stamp) and re.fullmatch("[0-9a-f]{8}", checksum)
    return path, plan


def stage(group, source):
    from folio_holdout import OUT, pin
    assert OUT not in (ROOT, source, Path.cwd()) and not OUT.is_relative_to(ROOT)
    assert not OUT.is_relative_to(source) and not source.is_relative_to(OUT)
    path, plan = catalogue(group)
    assert pin(OUT / "plan.json", path.read_bytes()) == REGISTRATIONS[group]
    for key, row in plan["choices"].items():
        for i, expected in enumerate(row["hashes"], 1):
            name = row["article"] + "v" + str(i)
            dest = OUT / "download" / key / f"v{i}.pdf"
            receipt = {"url": "https://export.arxiv.org/pdf/" + name}
            if not expected:
                receipt["status"] = EXCEPTIONS[group][key]
            else:
                path = source / (name + ".pdf")
                assert path.resolve().is_relative_to(source) and 0 < path.stat().st_size <= 24_000_000
                data = path.read_bytes()
                assert sha256(data).hexdigest() == expected
                assert row["checks"][i-1] == "%08x" % (zlib.crc32(data) & 0xffffffff)
                assert pin(dest, data) == expected
                receipt.update(status="ok", size=len(data), sha256=expected)
            pin(dest.with_suffix(".json"), receipt)


def main():
    cmd = argparse.ArgumentParser(description=__doc__)
    cmd.add_argument("--stage", choices=REGISTRATIONS)
    cmd.add_argument("--files", type=Path)
    args = cmd.parse_args()
    seen = set()
    for name in REGISTRATIONS:
        _, plan = catalogue(name)
        ids = {r["article"] for r in plan["choices"].values()}
        assert seen.isdisjoint(ids)
        seen.update(ids)
        print(name, len(ids), "registered", REGISTRATIONS[name])
    assert bool(args.files) == bool(args.stage)
    if args.stage:
        stage(args.stage, args.files.resolve(strict=True))


if __name__ == "__main__":
    main()
