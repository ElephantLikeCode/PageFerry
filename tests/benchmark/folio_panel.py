"""Within-document markup stress test on the full eLife and ACL follow-ups.

Use a fresh PF_LAB. Supply the folder which contains the ready pairs
subdirectory, not a directory of personal papers. This takes no network
access. Do not combine any of these repeated measurements with the
independent paper counts in the main study.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re
import subprocess

from folio_styles import (here, root, base, sha, pin, read, fitz, measure, rotated, TYPES,
                          LINE_QA, describe, LOCK)

PANELS = {
    "reports": ("ft", 60, 3187, "e94f1a60f9fbdc7f7bd383df6d8301eb78f73e02668ba479cf094c23a53c2c3d"),
    "editions": ("fu", 97, 5182, "f8374330ad6987a8ead566c566fd3c94ec9fc00b76c5b0fed23cdf64293845db"),
}


def checked_files(arm, source):
    prefix, count, total, checksum = PANELS[arm]
    folders = {d.name: d for d in sorted((source / "pairs").iterdir())
               if re.fullmatch(prefix + "[0-9]{2}", d.name) and (d / "lock.json").is_file()}
    assert len(folders) == count
    seals = {name: sha(d / "lock.json") for name, d in folders.items()}
    data = json.dumps(seals, sort_keys=True, separators=(",", ":")).encode()
    assert hashlib.sha256(data).hexdigest() == checksum
    assert sum(read(d / "lock.json")["n"] for d in folders.values()) == total
    return folders


def prepare(name, path):
    lock = read(path / "lock.json")
    assert not lock["personal"] and lock["group"] == "edition"
    assert [sha(path / f) for f in ("old.pdf", "new.pdf")] == lock["input_sha256"]
    assert sha(path / "truth.json") == lock["gold"]
    truth = read(path / "truth.json")
    dest = base / "inputs" / name
    seal = dest / "sealed.json"
    assert len(truth) == lock["n"]
    if not seal.exists():
        sums = [pin(dest / f"old{i}.pdf", rotated(path / "old.pdf", i, truth)) for i in range(4)]
        pin(seal, dict(next=pin(dest / "new.pdf", (path / "new.pdf").read_bytes()),
                       old=sums, n=lock["n"], source=sha(path / "lock.json")))
    ready = read(seal)
    assert ready["source"] == sha(path / "lock.json") and ready["n"] == lock["n"]
    assert ready["next"] == sha(dest / "new.pdf") == lock["input_sha256"][1]
    assert ready["old"] == [sha(dest / f"old{i}.pdf") for i in range(4)]
    fitz.TOOLS.store_shrink(100)


def evaluate(name, path, sink):
    ready = read(base / "inputs" / name / "sealed.json")
    truth = read(path / "truth.json")
    with fitz.open(path / "new.pdf") as target:
        cache = {}
        for turn in range(4):
            out = base / "output" / name / str(turn)
            receipt = read(out / "run.json")
            assert receipt["key"] == name and receipt["n"] == turn and receipt["qa"] == LINE_QA
            assert [receipt["old"], receipt["next"]] == [ready["old"][turn], ready["next"]]
            for mode in sink:
                file = out / (mode + ".pdf")
                expected = receipt["files"].get(mode)
                assert (sha(file) if file.exists() else None) == expected
                # An absent export has no transferred notes.
                result = measure(file if expected else path / "new.pdf",
                                 target, truth, turn, cache, name)
                if not expected:
                    assert not any(r["actual"] for r in result)
                sink[mode].extend(result)
    fitz.TOOLS.store_shrink(100)


def summary(arm, data):
    counts = {}
    for mode, records in data.items():
        counts[mode] = {}
        by_position = defaultdict(dict)
        for row in records:
            key = (row["source"], row["i"])
            assert row["kind"] not in by_position[key]
            by_position[key][row["kind"]] = row["result"]
        assert len(by_position) == PANELS[arm][2]
        assert all(len(v) == 4 for v in by_position.values())
        same = sum(len(set(v.values())) == 1 for v in by_position.values())
        print(mode, "same classification", same, "of", len(by_position))
        counts[mode]["consistent"] = same
        for kind in TYPES:
            selected = [r for r in records if r["kind"] == kind]
            assert len(selected) == len(by_position)
            stats = describe(selected)
            stats["unresolved"] = dict(Counter(r["group"] for r in selected
                                               if not r["known"] and r["actual"]))
            stats["joined"] = dict(Counter(r["result"] for r in selected if r["group"] == "joined"))
            stats["other"] = [[r["source"], r["i"], r["result"]] for r in selected
                              if r["known"] and r["result"] not in ("defer", "exact")]
            counts[mode][kind] = stats
            print(mode, kind, stats["positions"], stats["joined"], flush=True)
    pin(base / f"{arm}-details.json", data)
    print(arm, pin(base / f"{arm}-summary.json", counts))


if __name__ == "__main__":
    assert sha(root / "qa/PageFerry-Marks.html") == LINE_QA
    assert sha(here / "folio-column-lock.json") == LOCK
    assert sha(here / "grade.py") == read(here / "folio-column-lock.json")["grade"]
    assert fitz.VersionBind == "1.26.5"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("arm", choices=PANELS)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    folders = checked_files(args.arm, args.source)
    keys = list(folders)
    output = dict(raw=[], suggested=[])
    for offset in range(0, len(keys), 3):
        batch = keys[offset:offset + 3]
        for key in batch:
            prepare(key, folders[key])
        if any(not (base / "output" / k / str(i) / "run.json").exists()
               for k in batch for i in range(4)):
            subprocess.run(["node", here / "panel.mjs", base, *batch], check=True, timeout=1600)
        for key in batch:
            evaluate(key, folders[key], output)
            print(key, len(output["raw"]) // 4, flush=True)
    summary(args.arm, output)
