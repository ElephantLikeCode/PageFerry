"""Audit the scope of the joined-word stratum without consulting any tool.

Run on one prepared folder with the same Python dependencies as acl_stage.
Each row identifies whether the selected glyphs themselves differ after
ordinary normalisation. Separately, literal-only boundary matching may
give a second opinion. Neither changes the original reference. There are
no reader outputs, PDF strings, filenames or notes in the result.
"""
import argparse
import gc
import json
import os
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import acl_fetch
acl_fetch.base = Path(os.environ["PF_LAB"]).resolve()
from acl_boundary import BoundaryIndex
from acl_blind import assign
from acl_stage import fitz, flat_at, read, sha


def examine(old, new, choice):
    i, j = choice["source"], choice["page"]
    p, q = choice["before"], choice["after"]
    src = flat_at(old.text[i], p, 0)
    dst = flat_at(new.text[j], q, 0)
    assert src and dst and flat_at(old.text[i], p, 1) == flat_at(new.text[j], q, 1)
    scope = "context" if src == dst else "inside"
    second, why = assign(old, new, choice)
    result = {"scope": scope, "literal": why}
    if second:
        same = (second["page"], second["after"]) == (j, q)
        inverse, _ = assign(new, old, {"source": second["page"], "before": second["after"]})
        returns = inverse is not None and (inverse["page"], inverse["after"]) == (i, p)
        result.update(literal="same" if same else "other", reverse=returns,
                      before=second["left"], after=second["right"])
    return result


def inspect(directory, seal):
    assert fitz.VersionBind == "1.26.5"
    assert re.fullmatch(r"f[defhijklmnopqrstuvwx]\d{2}", directory.name)
    assert sha(directory / "lock.json") == seal
    metadata = read(directory / "lock.json")
    assert metadata["personal"] is False and metadata["group"] == "edition"
    assert sha(directory / "truth.json") == metadata["gold"]
    truth = read(directory / "truth.json")
    assert len(truth) == metadata["n"]
    targets = {k: t for k, t in truth.items() if t["kind"] == "joined"}
    if not targets:
        return {}
    paths = [directory / "old.pdf", directory / "new.pdf"]
    assert [sha(path) for path in paths] == metadata["input_sha256"]
    with fitz.open(paths[0]) as a, fitz.open(paths[1]) as b:
        left, right = BoundaryIndex(a), BoundaryIndex(b)
        rows = {}
        for name, entry in sorted(targets.items()):
            assert re.fullmatch(r"case-\d{4}", name)
            rows[int(name[-4:])] = examine(left, right, entry)
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="prepared pair directory")
    parser.add_argument("digest", help="SHA-256 of lock.json from the preparation record")
    args = parser.parse_args()
    result = inspect(args.folder, args.digest)
    print(json.dumps({"key": args.folder.name, "notes": result}, sort_keys=True))
    fitz.TOOLS.store_shrink(100)
    gc.collect()


if __name__ == "__main__":
    main()
