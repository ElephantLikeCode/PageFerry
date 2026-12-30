"""Secondary transfer check on two already registered samples. No downloads.
Keep at most one shortest real example per paper; record all exclusions.
"""
import json, sys, os, re
from pathlib import Path
from collections import Counter

import fitz
from folio_linecases import PageWords, stage, candidate_pairs, tokens
from folio_holdout import sha, OUT, pin
from folio_windows import choose

PLANS = {
    "fv": ("distance", 3, 48, "5d91913f757d31717fe2e7dd1a9bae9196a109ebbdeaee88411896214f9d8a38"),
    "fx": ("later", 4, 19, "49a6d787309b59a94d0977444fcf4e157927ff06b7bbe11cafed36c0dd6c931f"),
    "fw": ("parallel", 2, 97, "b0fd0f4c2ab357d815e886108b64a588ac19bb0d61ccfbcd4bdddf0813a4e0e4"),
}


def process(key, name, src, phase):
    d = src / "pairs" / key
    lock = json.loads((d / "lock.json").read_bytes())
    assert not lock["personal"]
    paths = [src / "download" / key / f"v{v}.pdf" for v in (1, phase)]
    assert lock["original"] == [sha(p.read_bytes()) for p in paths]
    (old, first), (new, second) = map(stage.clean, paths)
    assert first == second == "ok"
    record = {"campaign": name, "status": "no-window", "sources": lock["original"]}
    with fitz.open(stream=old, filetype="pdf") as a, fitz.open(stream=new, filetype="pdf") as b:
        books = [PageWords(d) for d in (a, b)]
        indexes = [tokens(book, doc) for book, doc in zip(books, (a, b))]
        pool, census = candidate_pairs(key, books, indexes)
        record["anchors"] = len(pool["D"])+len(pool["K"])
        record["possible"] = 0
        available = []
        for style in "DK":
            for i, anchor in enumerate(sorted(pool[style]), 1):
                obj = choose(anchor, pool, books)
                if obj is None:
                    continue
                record["possible"] += 1
                x, y, p, q, mode = obj
                available.append((max(len(x[0]), len(y[0])), style, i, obj))
        if not available:
            return record
        size, style, idx, (x, y, p, q, mode) = min(available)
        case = dict(source=p[0], page=q[0], before=x[0], after=y[0])
        folder = OUT / "quotes" / key
        with fitz.open(stream=old, filetype="pdf") as clean:
            original = stage.annotate(clean, [(case, x[1])])
        pair = [pin(folder / "old.pdf", original), pin(folder / "new.pdf", new)]
        gold = pin(folder / "truth.json", {"case-0001":case})
        record.update(status="ok", other=mode, style=style, inputs=pair, gold=gold,
                      size=[len(x[0]),len(y[0])])
    return record


def main():
    assert __debug__ and fitz.VersionBind == "1.26.5"
    parents = Path(sys.argv[1]).resolve()
    plan = {"plans": PLANS, "window": sha((Path(__file__).parent / "folio_windows.py").read_bytes()),
            "rules": sha(Path(__file__).read_bytes()),
            "spec": "Keep every pair. For each pair use the shortest admissible excerpt only. No replacement, no submissions to reference matchers. Reuse the fixed interface and scoring rules."}
    print(pin(OUT / "scope.json", plan), flush=True)
    results = {}
    for arm, (name, phase, number, seal) in PLANS.items():
        root = parents / name
        assert sha((root / "plan.json").read_bytes()) == seal
        ids = [x.parent.name for x in sorted((root / "pairs").glob("*/lock.json"))]
        assert len(ids) == number and all(re.fullmatch(arm + "[0-9]{2}", k) for k in ids)
        for key in ids:
            path = OUT / "details" / (key + ".json")
            if not path.is_file():
                pin(path, process(key, name, root, phase))
            line = json.loads(path.read_bytes())
            results[key] = line
            print(key, line["status"], line["anchors"], line["possible"], flush=True)
    assert len(results) == 164
    print(Counter(v["status"] for v in results.values()))
    print(pin(OUT / "windows.json", results), flush=True)


if __name__ == "__main__":
    main()
