"""A targeted check of *printed* line endings, independent of either reader.
Use the locked revision list. Do not combine enriched and ordinary cases.
Requires PyMuPDF 1.26.5. No data is retrieved or sent here.
"""
import re
import sys
import json
import zlib
from pathlib import Path
from collections import Counter, defaultdict

import fitz
from folio_holdout import OUT, pin, sha, HERE

sys.path.insert(0, str(HERE.parent))
import acl_fetch

acl_fetch.base = OUT
import acl_stage as stage

LOCK = "735fb75175ebf3e03b49bb54c142b3fb7db624cbb07c90fb3f906ed660e2a539"
CAP = 12
WINDOW = 32
TERMS = re.compile(r"(?<![\w-])([a-zA-Z]{2,26})(?:([-|])([a-zA-Z]{2,26}))?(?![\w-])")
BATCH = "MRADKS"


class PageWords(stage.Index):
    """Do not overload NUL as a page separator. A font can emit it.
    Retain the original glyphs but reject any window containing NUL.
    """
    def __init__(self, doc):
        self.text = [stage.lines(p) for p in doc]
        self.data = [stage.join(t) for t in self.text]
        self.pages = [[t[0][i][0] for t in self.data] for i in [0, 1]]

    def unique(self, phrase, mode):
        found = None
        for k, raw in enumerate(self.pages[mode]):
            index = raw.find(phrase)
            if index < 0:
                continue
            if found is not None or raw.find(phrase, index+1) >= 0:
                return
            found = (k, index)
        return found

    def has(self, phrase):
        return any(phrase in raw for raw in self.pages[1])


def tokens(book, doc):
    """Map whole words to physical shapes, preserving genuine whitespace.
    | is inserted only at an eligible boundary. The position map and
    characters must agree with the independent PDF geometry index.
    """
    rows = []
    for page in doc:
        p = page.number
        normalized = book.pages[1][p]
        sequence = []
        offsets = []
        index = 0
        line_id = 0
        for block in page.get_text("rawdict", flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
            lines = block.get("lines", [])
            for j, line in enumerate(lines):
                cells = [c["c"] for span in line["spans"] for c in span["chars"]]
                assert [c for c in cells if not c.isspace()] == [c for c, _ in book.text[p][line_id][1]]
                line_id += 1
                raw = "".join(cells).strip()
                cut = False
                for i, c in enumerate(raw):
                    if c.isspace():
                        sequence.append(" ")
                        offsets.append(index)
                        continue
                    text = stage.compact(c)
                    if i == len(raw)-1 and text == "-":
                        if c in "-‐" and j + 1 < len(lines):
                            x, y, r, b = line["bbox"]
                            xx, yy, rr, bb = lines[j+1]["bbox"]
                            cut = (abs(x-xx) < 24 and min(r,rr)-max(x,xx) > 15
                                   and 0 < yy-y <= max(4, b-y)*2.2
                                   and re.search("[a-zA-Z]{2}$", "".join(sequence[-2:])) is not None)
                        continue
                    for ch in text:
                        assert ch == normalized[index]
                        sequence.append(ch if ch != "|" else " ")
                        offsets.append(index)
                        index += 1
                sequence.append("|" if cut else " ")
                offsets.append(index)
        assert line_id == len(book.text[p]) and index == len(normalized)
        body = "".join(sequence)
        terms = {}
        for match in TERMS.finditer(body):
            word, link, last = match.groups()
            form = match[0].replace("|", "")
            if not 6 <= len(form) <= 32 or not re.search("[a-z]{2}", form):
                continue
            start, end = offsets[match.start()], offsets[match.end()-1]+1
            assert end-start == len(form) and normalized[start:end] == form
            terms[(start, end)] = (link or "o", len(word))
        rows.append(terms)
    return rows


def connect(src, dst, other, page, segment, offset):
    """A unique ±32 nonspace window, with and without an inline dash.
    Reject the entire choice if both spellings have support.
    """
    start, end = segment
    raw = src.pages[1][page]
    if start < WINDOW or end + WINDOW > len(raw):
        return
    left, right = raw[start-WINDOW:start], raw[end:end+WINDOW]
    word = raw[start:end]
    plain, dashed = left + word + right, left + word[:offset] + "-" + word[offset:] + right
    if "\0" in plain or src.unique(plain, 1) != (page, start-WINDOW) or src.has(dashed):
        return
    if dst.has(plain) == dst.has(dashed):
        return
    inline = dst.has(dashed)
    found = dst.unique(dashed if inline else plain, 1)
    if not found:
        return
    q, pos = found
    seg = pos + WINDOW, pos + WINDOW + len(word) + int(inline)
    marker, pos = other[q].get(seg, ("", 0))
    if not marker or inline != (marker == "-") or inline and pos != offset:
        return
    return q, seg, marker, pos


def candidate_pairs(key, books, tables):
    result = defaultdict(list)
    seen = set()
    census = Counter()
    for side in (0, 1):
        for page, words in enumerate(tables[side]):
            for segment, (link, offset) in words.items():
                if link != "|":
                    continue
                census["priorEnds" if not side else "nextEnds"] += 1
                obj = connect(books[side], books[1-side], tables[1-side], page, segment, offset)
                if not obj:
                    continue
                q, seg, marker, pos = obj
                src, dst = (page, *segment), (q, *seg)
                if side:
                    src, dst = dst, src
                if marker == "|":
                    kind = "S" if offset == pos else "M"
                    if side:
                        assert (src, dst) in seen
                        continue
                elif marker == "-":
                    kind = "K" if side else "D"
                else:
                    kind = "A" if side else "R"
                assert (src, dst) not in seen
                seen.add((src, dst))
                rank = stage.key("visible-line-v1", key, src, dst)
                result[kind].append((rank, src, dst))
    return result, census


def sample(key, a, b, *, words_only=False):
    books = [PageWords(doc) for doc in (a, b)]
    tables = [tokens(book, doc) for book, doc in zip(books, (a, b))]
    pool, census = candidate_pairs(key, books, tables)
    occupied = [defaultdict(set), defaultdict(set)]
    chosen = []
    for kind in BATCH:
        taken = 0
        census[kind] = len(pool[kind])
        for rank, src, dst in sorted(pool[kind]):
            if taken >= CAP:
                break
            pad = 12 if not words_only and rank[-1] % 2 else 0
            span = []
            for side, (page, start, end) in enumerate([src, dst]):
                loc = books[side].point(page, start-pad, end+pad, 1)
                if not loc or occupied[side][page].intersection(map(tuple, loc[0])):
                    break
                span.append(loc)
            if len(span) != 2:
                continue
            for side, q in enumerate([src[0], dst[0]]):
                occupied[side][q].update(map(tuple, span[side][0]))
            before = stage.flat_at(books[0].text[src[0]], span[0][0], 0)
            after = stage.flat_at(books[1].text[dst[0]], span[1][0], 0)
            note = dict(source=src[0], page=dst[0], before=span[0][0], after=span[1][0],
                        first=src, next=dst, stratum=kind, wide=bool(pad),
                        literal=before == after, kind="printed" if before == after else "joined")
            chosen.append((note, span[0][1]))
            taken += 1
    chosen.sort(key=lambda v: (v[0]["source"], v[0]["before"][0]))
    return chosen, census


def prepare(key, entry):
    base = OUT / "download" / key
    paths = []
    originals = []
    for i, crc in enumerate(entry["checks"], 1):
        path = base / f"v{i}.pdf"
        record = json.loads(path.with_suffix(".json").read_bytes())
        assert record["url"] == "https://aclanthology.org/" + entry["article"] + f"v{i}.pdf"
        if record["status"] != "ok":
            return {"status": record["status"]}
        data = path.read_bytes()
        assert "%08x" % (zlib.crc32(data) & 0xffffffff) == crc
        assert sha(data) == record["sha256"]
        paths.append(path)
        originals.append(record["sha256"])
    return with_files(key, paths, originals)


def with_files(key, paths, originals, *, words_only=False):
    (old, first), (new, second) = map(stage.clean, paths)
    if (first, second) != ("ok", "ok"):
        return {"status": "preflight", "reasons": [first, second]}
    with fitz.open(stream=old, filetype="pdf") as a, fitz.open(stream=new, filetype="pdf") as b:
        selected, census = sample(key, a, b, words_only=words_only)
        if not selected:
            return {"status": "empty", "census": census, "original": originals}
        data = stage.annotate(a, selected)
        with fitz.open(stream=data, filetype="pdf") as chk:
            assert len(chk) == len(a) and all(stage.lines(p) == stage.lines(q) for p, q in zip(chk, a))
        assert not any(list(p.annots()) for p in b)
        truth = {f"case-{i:04d}": record for i, (record, _) in enumerate(selected, 1)}
        d = OUT / "pairs" / key
        files = [pin(d / "old.pdf", data), pin(d / "new.pdf", new)]
        lock = dict(n=len(truth), original=originals, gold=pin(d / "truth.json", truth), personal=False,
                    input_sha256=files, group="edition", split="hold", kind=Counter(q["kind"] for q in truth.values()))
        return dict(status="ok", census=census, lock=pin(d / "lock.json", lock), n=len(truth),
                    inputs=sha("".join(files).encode()), gold=lock["gold"],
                    flags="".join(q["stratum"].lower() if q["wide"] else q["stratum"] for q in truth.values()))


def main():
    assert __debug__ and fitz.VersionBind == "1.26.5" and OUT != Path.cwd()
    raw = (OUT / "plan.json").read_bytes()
    assert sha(raw) == LOCK
    plan = json.loads(raw)
    rows = {}
    for key, entry in plan["choices"].items():
        assert re.fullmatch("fy[0-9]{2}", key)
        p = OUT / "prepared" / (key + ".json")
        if not p.exists() or "--check" in sys.argv:
            if not (OUT / "download" / key / "v1.json").exists():
                continue
            one = json.loads((OUT / "download" / key / "v1.json").read_bytes())
            if one["status"] == "ok" and not (OUT / "download" / key / "v2.json").exists():
                continue
            res = prepare(key, entry)
            pin(p, res)
            print(key, res["status"], res.get("n", 0), flush=True)
        rows[key] = json.loads(p.read_bytes())
    print(len(rows), Counter(r["status"] for r in rows.values()),
          Counter("".join(r.get("flags", "").upper() for r in rows.values())), flush=True)
    if len(rows) == 70:
        print(pin(OUT / "ready.json", {"plan": LOCK, "readers": plan["readers"], "records": rows}), flush=True)


if __name__ == "__main__":
    main()
