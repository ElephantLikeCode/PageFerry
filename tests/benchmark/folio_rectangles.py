"""Local PyMuPDF adapter. Send numeric geometry to MoonBit, never page text.

Read jobs on stdin from tools/folio-grids.mjs. Only locked non-personal
benchmark pairs are eligible. Deliberately independent of grade.py and the
scores directory. Nothing in this adapter decides whether a mark matches.
"""
from contextlib import ExitStack
import hashlib
import json
from pathlib import Path
import re
import sys
import fitz


def emit(*values):
    print(json.dumps(values, ensure_ascii=True, separators=(",", ":"), allow_nan=False))


def require(condition):
    if not condition:
        raise ValueError("Unexpected PDF, input identity or annotation type")


def glyphs(page):
    flags = fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES
    lines, bounds, text = [], [], []
    for block in page.get_text("rawdict", flags=flags)["blocks"]:
        for line in block.get("lines", []):
            start = len(bounds)
            for span in line["spans"]:
                for ch in span["chars"]:
                    text.append(ch["c"])
                    if not ch["c"].isspace():
                        bounds.extend(ch["bbox"])
            lines.append((len(bounds) - start) // 4)
    return lines, bounds, text


def vertices(page, copy):
    for mark in page.annots():
        require(mark.type[1] == "Highlight")
        tags = set(re.findall(r"case-[0-9]{4}", mark.info.get("content", "")))
        yield {"copy": copy, "id": next(iter(tags)) if len(tags) == 1 else "",
               "vertices": [n for point in mark.vertices for n in point]}


def transmit(key, folder, out):
    require(folder.name == key == out.name and
            re.fullmatch(r"f[abcdefghijklmnopqrstuvwx]\d\d|p[cdelmxyz]\d{3}|h[eir]\d\d", key))
    seal = json.loads((folder / "lock.json").read_bytes())
    require(seal["personal"] is False)
    raw = (folder / "truth.json").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == seal["gold"])
    truth = json.loads(raw)
    require(len(truth) == seal["n"])
    records = [dict(id=k, kind=t["kind"], page=t["page"], after=t["after"])
               for k, t in sorted(truth.items())]
    run = json.loads((out / "run.json").read_bytes())
    require(run["ok"] and run["input_sha256"] == seal["input_sha256"])
    # Optional struct fields in the MoonBit wire format are omitted.
    for record in records:
        if record["page"] is None:
            del record["page"]
    with ExitStack() as opened:
        original = opened.enter_context(fitz.open(folder / "new.pdf"))
        docs = {}
        for mode, filename in enumerate(("raw.pdf", "suggested.pdf")):
            path = out / filename
            require(path.is_file() == (filename in run["out"]))
            if path.is_file():
                docs[mode] = opened.enter_context(fitz.open(path))
                require(len(docs[mode]) == len(original))
            else:
                # PageFerry emits no PDF when the write list is empty.
                # Require a complete ledger, not just a missing file.
                require("positions.json" in run["out"])
                positions = json.loads((out / "positions.json").read_bytes())
                require(len(positions) == len(truth))
                require({a["note"] for a in positions} == set(truth))
                if mode == 1 and run.get("mode") == "automatic only":
                    # A separately recorded retry of the automatic copy.
                    # The other export failed. Its outcome is unavailable,
                    # never an empty list of recommendations.
                    require(0 in docs and run["tool"].endswith("solo"))
                    require(re.fullmatch(r"[0-9a-f]{64}", run["supplement"]))
                    require(out.parent.name == run["tool"])
                    first = out.parent.parent / run["tool"][:-4] / key / "run.json"
                    data = first.read_bytes()
                    require(hashlib.sha256(data).hexdigest() == run["supplement"])
                    prior = json.loads(data)
                    require(prior["ok"] is False and prior["key"] == key)
                    require(prior["qa"] == run["qa"] and prior["input_sha256"] == seal["input_sha256"])
                    require(prior["tool"] + "solo" == run["tool"])
                else:
                    require(not any(a["opts"] if mode else a["status"] == "same" for a in positions))
        emit("pair", key, len(original), records, list(docs))
        for i, page in enumerate(original):
            copies = {n: doc[i] for n, doc in docs.items()}
            marks = [mark for n, p in copies.items() for mark in vertices(p, n)]
            if marks:
                grid = glyphs(next(iter(copies.values())))
                require(grid == glyphs(page))
                require(all(grid == glyphs(p) for p in list(copies.values())[1:]))
                emit("page", i, grid[0], grid[1], marks)
            else:
                text = page.get_text()
                require(all(text == p.get_text() for p in copies.values()))
                emit("page", i, [], [], [])
        emit("done", key)
    fitz.TOOLS.store_shrink(75)


if __name__ == "__main__":
    require(fitz.VersionBind == "1.26.5")
    for job in sys.stdin:
        key, source, output = json.loads(job)
        transmit(key, Path(source), Path(output))
