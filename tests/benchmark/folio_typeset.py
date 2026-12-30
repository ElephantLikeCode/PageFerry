"""Additional, deliberately difficult marks on *reused* public papers.

Read only the locked reference inputs, never scores or candidate outputs.
Use a separate empty PF_LAB and supply one or more previous study folders.
These stress tests do not estimate real-world frequencies or precision.
"""
from collections import Counter, defaultdict
from pathlib import Path
import gc
import hashlib
import sys

from folio_supplement import Pagewise, out, pin, read, sha, st
from folio_hyphens import page_map, selected

HERE = Path(__file__).resolve().parent
ARMS = ("raised", "inside", "scale", "kept")
FLAGS = st.fitz.TEXTFLAGS_RAWDICT & ~st.fitz.TEXT_PRESERVE_IMAGES


def offset_pairs(doc):
    for p, page in enumerate(doc):
        for line in (ln for b in page.get_text("rawdict", flags=FLAGS)["blocks"]
                     for ln in b.get("lines", [])):
            yield p, line


def raw_row(line):
    return "".join(ch["c"] for span in line["spans"] for ch in span["chars"])


def layouts(doc):
    rows = [[] for _ in doc]
    for p, line in offset_pairs(doc):
        rows[p].append(raw_row(line))
    return [page_map(lines) for lines in rows]


def candidates(doc, key, target):
    """Choose at most six per stratum by digest order, never by reader success."""
    choices = defaultdict(list)
    target_words = {(s, gap) for _, words in target for s, gap, _ in words}
    current = Counter()
    lines = [[] for _ in doc]
    for p, ln in offset_pairs(doc):
        line = current[p]
        current[p] += 1
        lines[p].append(raw_row(ln))
        cells = [(s, c) for s in ln["spans"] for c in s["chars"] if not c["c"].isspace()]
        if not 4 <= len(cells) <= 210 or list(ln["dir"]) != [1, 0]:
            continue
        for i, (span, ch) in enumerate(cells):
            size = span["size"]
            if size <= 0:
                continue
            height = (ch["bbox"][3] - ch["bbox"][1]) / size
            prefix = st.key("folio-ink-1", key, p, line, i)
            if height >= 4 and i + 4 <= len(cells):
                # A Type 3 font can use a scale much smaller than the ink.
                stop = i
                while stop < min(i+12, len(cells)) and cells[stop][0] is span:
                    stop += 1
                if stop-i < 4:
                    continue
                kind, begin = "scale", i
            elif i >= 4 and "CMEX" in span["font"].upper():
                jump = (cells[i-1][1]["origin"][1] - ch["origin"][1])/size
                begin = max(0, i-12-prefix[1] % 40)
                if .45 <= jump <= 1.12:
                    kind, stop = "raised", i+1
                elif height >= 1.55 and i+4 <= len(cells):
                    kind, stop = "inside", min(i+13, len(cells))
                else:
                    continue
            else:
                continue
            pts = [[line, j] for j in range(begin, stop)]
            choices[kind].append((prefix, p, pts))
    # Only this stratum consults target spelling during sampling. The
    # context-based boundary reference below must still succeed separately.
    for p, rows in enumerate(lines):
        for word, broken, covered in page_map(rows)[1]:
            if (word, not broken) not in target_words:
                continue
            loc = sorted(covered)
            digest = st.key("folio-word-1", key, p, *loc[0])
            (i, start), (j, last) = loc[0], loc[-1]
            pad = (0, 6, 18)[digest[0] % 3]
            n = len("".join(rows[j].split()))
            pts = [[i, k] for k in range(max(start-pad, 0), start)]
            pts += [list(t) for t in loc]
            pts += [[j, k] for k in range(last+1, min(n, last+1+pad))]
            choices["kept"].append((digest, p, pts))
    return choices, [page_map(rows) for rows in lines]


def sample(doc, a, b, key, target):
    raw, origin = candidates(doc, key, target)
    taken = defaultdict(set)
    result = []
    for arm in ARMS:
        count = 0
        for _, p, pts in sorted(raw[arm]):
            if count == 6:
                break
            if taken[p].intersection(map(tuple, pts)):
                continue
            old = st.visible(a.text[p], pts)
            if not old:
                continue
            quote = st.flat_at(a.text[p], pts, 0)
            if "\0" in quote or "\ufffd" in quote:
                continue
            match = st.find(a, b, p, pts, 0)
            loc = dict(source=p, stratum=arm, before=pts)
            if isinstance(match, str):
                loc.update(kind="unknown", literal=False, page=None, after=[])
            else:
                page, after = match
                if arm == "kept":
                    words = selected(origin[p], pts)[1]
                    next_words = selected(target[page], after)[1]
                    if not any((word, not broken) in next_words for word, broken in words):
                        continue
                loc.update(kind="printed", literal=True, page=page, after=after)
            result.append((loc, old))
            taken[p].update(map(tuple, pts))
            count += 1
    return sorted(result, key=lambda pair: (pair[0]["source"], pair[0]["before"][0]))


def prepare(key, source, seal):
    assert seal == sha(source/"lock.json")
    m = read(source/"lock.json")
    paths = [source/"old.pdf", source/"new.pdf"]
    assert m["personal"] is False and m["group"] == "edition"
    assert [sha(f) for f in paths] == m["input_sha256"]
    old, status = st.clean(paths[0])
    assert status == "ok"
    with st.fitz.open(stream=old, filetype="pdf") as doc, st.fitz.open(paths[1]) as new:
        # No inventory, labels or positions of the old marks are imported.
        assert not any(list(p.annots()) for p in doc)
        chosen = sample(doc, Pagewise(doc), Pagewise(new), source.name, layouts(new))
        if not chosen:
            return {"status": "empty"}
        data = st.annotate(doc, chosen)
    truth = {f"case-{i:04d}": t for i, (t, _) in enumerate(chosen, 1)}
    pair = out/"pairs"/key
    fields = dict(Counter(t["kind"] for t in truth.values()))
    ids = [pin(pair/"old.pdf", data), pin(pair/"new.pdf", paths[1].read_bytes())]
    lock = dict(n=len(truth), input_sha256=ids, gold=pin(pair/"truth.json", truth),
                group="edition", personal=False, split="diagnostic", original=m["original"], kind=fields)
    return dict(status="ok", kind=fields, n=len(truth), lock=pin(pair/"lock.json", lock))


def main(folders):
    parent = read(HERE.parent.parent/"docs/folio/hyphens.json")["papers"]
    paths = {}
    for root in folders:
        assert root != out and not out.is_relative_to(root)
        for seal in (root/"pairs").glob("f*/lock.json"):
            key = seal.parent.name
            if key not in parent:
                continue
            lock = read(seal)
            sig = hashlib.sha256("".join(lock["input_sha256"]).encode()).hexdigest()
            if sig != parent[key]["inputs"]:
                continue
            assert key not in paths
            paths[key] = seal.parent
    assert paths.keys() == parent.keys() and len(paths) == 334
    choices = {f"pm{i:03d}": {"parent": k, "lock": sha(paths[k]/"lock.json")}
               for i, k in enumerate(sorted(paths), 1)}
    print("Plan", pin(out/"plan.json", dict(choices=choices, script=sha(Path(__file__)),
        policy="Reused documents only. All four strata, no selection by match outcomes.")), flush=True)
    for key, entry in choices.items():
        dest = out/"prepared"/(key+".json")
        if dest.exists():
            continue
        result = prepare(key, paths[entry["parent"]], entry["lock"])
        pin(dest, result)
        print(key, entry["parent"], result["status"], result.get("n", 0), flush=True)
        st.fitz.TOOLS.store_shrink(100)
        gc.collect()


if __name__ == "__main__":
    main([Path(p).resolve() for p in sys.argv[1:]])
