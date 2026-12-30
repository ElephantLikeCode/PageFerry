"""Two separate tasks on the same registered revisions. Never pool them.

Use one fresh PF_LAB per task and supply the directory containing the
frozen plan and downloads. Inputs and prior work are left untouched.
"""
import argparse
from collections import Counter
from pathlib import Path
import json
import zlib

import fitz
from folio_holdout import OUT, pin, sha
from folio_linecases import with_files
from folio_supplement import Pagewise, st

PLAN = "8c7503f7aa7ab0647597f56b88ce9f8af651545051f7ba3cd3884d165f6e6cee"


def read(p):
    return json.loads(p.read_bytes())


def inputs(root, key, row):
    if (root / "exceptions" / (key + ".json")).is_file():
        return [], "unavailable"
    result = []
    versions = sorted(row["blobs"]) if "blobs" in row else ("1", "2")
    for v in versions:
        path = root / "download" / key / ("v" + v + ".pdf")
        if not path.with_suffix(".json").is_file():
            return [], "waiting"
        receipt = read(path.with_suffix(".json"))
        if receipt.get("status", "ok") != "ok":
            return [], receipt["status"]
        data = path.read_bytes()
        assert receipt["sha256"] == sha(data)
        if "blobs" in row:
            assert row["blobs"][v] == [receipt["git"], len(data)]
        else:
            assert "%08x" % (zlib.crc32(data) & 0xffffffff) == row["checks"][int(v)-1]
        result.append(path)
    assert len(result) == 2
    return result, "ok"


def prepare(root, task, check, *, registration=PLAN, size=60):
    assert __debug__ and fitz.VersionBind == "1.26.5"
    assert OUT not in (Path.cwd(), root) and not OUT.is_relative_to(root)
    assert not root.is_relative_to(OUT)
    raw = (root / "plan.json").read_bytes()
    assert sha(raw) == registration
    plan = json.loads(raw)
    assert len(plan["choices"]) == size
    pin(OUT / "plan.json", {"source": registration, "task": task, "choices": plan["choices"]})
    st.Index = Pagewise
    done = {}
    for key, row in plan["choices"].items():
        dest = OUT / "prepared" / (key + ".json")
        if dest.is_file() and not check:
            done[key] = read(dest)
            continue
        paths, status = inputs(root, key, row)
        if status == "waiting":
            continue
        if status != "ok":
            record = {"status": status}
        elif task == "words":
            original = [sha(path.read_bytes()) for path in paths]
            record = with_files(key, paths, original, words_only=True)
            assert not record.get("flags") or record["flags"].isupper()
        else:
            record = st.prepare(key, paths)
        pin(dest, record)
        done[key] = record
        print(key, record["status"], record.get("n", 0), flush=True)
        fitz.TOOLS.store_shrink(75)
    print(task, len(done), Counter(r["status"] for r in done.values()),
          sum(r.get("n", 0) for r in done.values()),
          Counter("".join(r.get("flags", "") for r in done.values())), flush=True)
    if len(done) == size:
        print(pin(OUT / "ready.json", {"source": registration, "task": task, "records": done}))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    p.add_argument("task", choices=["words", "ordinary"])
    p.add_argument("--check", action="store_true")
    p.add_argument("--cohort", choices=["terms", "pilot", "test"], default="terms")
    args = p.parse_args()
    if args.cohort == "terms":
        prepare(args.folder.resolve(), args.task, args.check)
    else:
        from folio_counterset import STUDY, TEST
        prepare(args.folder.resolve(), args.task, args.check,
                registration=STUDY if args.cohort == "pilot" else TEST, size=72)
