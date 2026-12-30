"""Secondary diagnostic. Use all 25 eligible inline/line-end anchors, not just
the 24 selected for the automatic trial. Pick the shortest exact published
excerpt reaching a second ordinary rewrap, on the same page of each edition.
No reference to PageFerry outputs, script bindings or reader code.
"""
from collections import Counter
from pathlib import Path
from folio_linecases import PageWords, stage, candidate_pairs, tokens
from folio_holdout import sha, OUT, pin
import json
import fitz

STAMP = "d4b566801a260df77bcfe48194aa8ade28ed4a5c9352b9f781ab94db584f84dc"


def physical(book, segment):
    page, lo, hi = segment
    result = book.point(page, lo, hi, 1)
    if not result:
        return
    slots, quads = result
    # Exclude changes of column and non-consecutive printed lines.
    bounds = [q.rect for q in quads]
    for a, b in zip(bounds, bounds[1:]):
        if not 0 < b.y0-a.y0 <= max(a.height, b.height)*2.4:
            return
    raw = stage.at(book.text[page], slots)
    if "\ufffd" in raw or "\0" in raw:
        return
    text = []
    prev = slots[0][0]
    for i, j in slots:
        if i != prev:
            text.append("\n")
        text.append(book.text[page][i][1][j][0])
        prev = i
    return slots, quads, "".join(text)


def cover(x, y):
    if x[0] != y[0] or x[1] == y[1]:
        return
    return x[0], min(x[1], y[1]), max(x[2], y[2])


def choose(anchor, all_pairs, books):
    _, left, right = anchor
    options = []
    for mode in "RAM":
        for _, u, v in all_pairs[mode]:
            src, dst = cover(left, u), cover(right, v)
            if not src or not dst or (left[1] < u[1]) != (right[1] < v[1]):
                continue
            width = max(src[2]-src[1], dst[2]-dst[1])
            if width <= 400:
                options.append((width, src, dst, mode))
    for width, src, dst, mode in sorted(options):
        a, b = physical(books[0], src), physical(books[1], dst)
        if not (a and b):
            continue
        # This probe is about visible hyphens alone, not text changes.
        # Require all other characters, punctuation and case to agree.
        flat = lambda t: t.replace("\n", "").replace("-", "").replace("‐", "")
        if flat(a[2]) != flat(b[2]):
            continue
        if max(len(a[0]), len(b[0])) > 440:
            continue
        return a, b, src, dst, mode


def process(key, entry):
    paths = [OUT / "download" / key / name for name in ("v1.pdf", "v2.pdf")]
    src = OUT / "pairs" / key
    assert sha((src / "lock.json").read_bytes()) == entry["lock"]
    pins = json.loads((src / "lock.json").read_bytes())
    assert pins["original"] == [sha(p.read_bytes()) for p in paths]
    (old, first), (new, second) = map(stage.clean, paths)
    assert first == second == "ok"
    results = {}
    with fitz.open(stream=old, filetype="pdf") as a, fitz.open(stream=new, filetype="pdf") as b:
        books = [PageWords(d) for d in (a, b)]
        tables = [tokens(book, doc) for book, doc in zip(books, (a, b))]
        pool, _ = candidate_pairs(key, books, tables)
        for style in "DK":
            assert len(pool[style]) == entry["census"][style]
            for i, anchor in enumerate(sorted(pool[style]), 1):
                tag = key + style + str(i)
                obj = choose(anchor, pool, books)
                if not obj:
                    results[tag] = {"status":"no-window"}
                    continue
                x, y, old_span, new_span, mode = obj
                case = dict(source=old_span[0], page=new_span[0], before=x[0], after=y[0])
                folder = OUT / "quotes" / tag
                with fitz.open(stream=old, filetype="pdf") as clean:
                    original = stage.annotate(clean, [(case, x[1])])
                pair = [pin(folder / "old.pdf", original), pin(folder / "new.pdf", new)]
                gold = pin(folder / "truth.json", {"case-0001":case})
                results[tag] = dict(status="ok", other=mode, inputs=pair, gold=gold,
                                    size=[len(x[0]),len(y[0])])
    return results


def main():
    raw = (OUT / "ready.json").read_bytes()
    assert __debug__ and sha(raw) == STAMP
    results = {}
    for key, rec in json.loads(raw)["records"].items():
        if not rec.get("census", {}).get("D") and not rec.get("census", {}).get("K"):
            continue
        part = process(key, rec)
        print(key, len(part), Counter(m["status"] for m in part.values()), flush=True)
        results.update(part)
    assert len(results) == 25
    print(Counter(v["status"] for v in results.values()))
    print(pin(OUT / "windows.json", results))


if __name__ == "__main__":
    main()
