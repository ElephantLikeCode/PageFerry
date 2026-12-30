"""Targeted *source-only* selection on the same public revision pairs.

This deliberately oversamples highlights close to line-end hyphens. It
measures a different distribution from the general sample. Never add the
two counts together as if they were independent. Generate two fresh labs:
PF_LAB=.../ends6 python folio_boundary.py SIXTH LARGE
PF_LAB=.../ends7 python folio_boundary.py SEVENTH
Use the locally obtained downloads. No reader, network, score or prediction
file is consulted when selecting a highlight.
"""
from collections import Counter, defaultdict
import gc
from pathlib import Path
import re
import sys
from folio_supplement import out, st, Pagewise, read, pin, sha

ARMS = ("start", "end", "across", "adjacent")


def sample(key, book):
    source = []
    for page, text in enumerate(book.text):
        for j in range(len(text)-1):
            left, right = ["".join(c for c, _ in t[1]) for t in text[j:j+2]]
            if not (18 <= len(left) <= 150 and 18 <= len(right) <= 150):
                continue
            x, y = re.search(r"[a-z]{2,}[-‐]$", left), re.match(r"^[a-z]{2,}", right)
            if x and y:
                source.append((st.key("boundary1", key, page, j), page, j, x.start(), y.end()))
    chosen, occupied = [], defaultdict(set)
    counts = Counter()
    # Randomise order by a stable digest. Balance strata even in short papers.
    for seed, page, j, begin, end in sorted(source):
        if len(chosen) == len(ARMS)*8:
            break
        text = book.text[page]
        left, right = len(text[j][1]), len(text[j+1][1])
        width = 14 + seed[1] % 18
        order = sorted(ARMS, key=lambda arm: (counts[arm], st.key(seed.hex(), arm)))
        for arm in order:
            if counts[arm] == 8:
                continue
            def run(line, start, stop):
                return [[line, i] for i in range(start, stop)]
            if arm == "start":
                pts = run(j+1, 0, min(width, right))
            elif arm == "end":
                # Stop before the printed dash. Do not erase edge glyphs.
                pts = run(j, max(0, left-1-width), left-1)
            elif arm == "across":
                pad = seed[2] % 18
                pts = run(j, max(0, begin-pad), left)+run(j+1, 0, min(end+pad, right))
            else:
                pts = run(j+1, end+2, min(end+2+width, right))
            if len(pts) < 4 or occupied[page].intersection(map(tuple, pts)):
                continue
            term = st.flat_at(text, pts, 0)
            if "\0" in term or "\ufffd" in term or len(term) < 4 or not any(c.isalpha() for c in term):
                continue
            geom = st.visible(text, pts)
            if geom:
                occupied[page].update(map(tuple, pts))
                chosen.append((page, arm, pts, geom))
                counts[arm] += 1
                break
    return sorted(chosen, key=lambda item: (item[0], item[2][0])), len(source)


def reference(key, paths):
    old, first = st.clean(paths[0])
    new, second = st.clean(paths[1])
    if (first, second) != ("ok", "ok"):
        return dict(status="preflight", reasons=[first, second])
    with st.fitz.open(stream=old, filetype="pdf") as a:
        A = Pagewise(a)
        chosen, count = sample(key, A)
        if not chosen:
            return dict(status="empty", eligible=count)
        with st.fitz.open(stream=new, filetype="pdf") as b:
            B = Pagewise(b)
        tags, items = Counter(), []
        for page, arm, pts, geom in chosen:
            item = dict(source=page, stratum=arm, before=pts)
            first = st.find(A, B, page, pts, 0)
            if isinstance(first, str):
                second = st.find(A, B, page, pts, 1)
                if isinstance(second, str):
                    tags[first + "/" + second] += 1
                    item.update(kind="unknown", literal=False, page=None, after=[])
                else:
                    item.update(kind="joined", literal=False, page=second[0], after=second[1])
            else:
                item.update(kind="printed", literal=True, page=first[0], after=first[1])
            items.append((item, geom))
        annotated = st.annotate(a, items)
    truth = {f"case-{i:04d}": item for i, (item, _) in enumerate(items, 1)}
    folder = out / "pairs" / key
    digests = [pin(folder / "old.pdf", annotated), pin(folder / "new.pdf", new)]
    kinds = dict(Counter(item["kind"] for item in truth.values()))
    lock = dict(n=len(truth), input_sha256=digests, gold=pin(folder/"truth.json", truth),
                group="edition", personal=False, split="hold", original=[sha(p) for p in paths], kind=kinds)
    return dict(status="ok", eligible=count, n=len(truth), kind=kinds, unknown=dict(tags),
                lock=pin(folder/"lock.json", lock))


def main(primary, supplement=None):
    assert out != primary and out != supplement
    choices = read(primary/"plan.json")["choices"]
    extra = read(supplement/"plan.json") if supplement else {}
    if extra:
        assert extra["source"] == sha(primary / "plan.json")
    plan = {}
    for k, entry in choices.items():
        assert re.fullmatch("f[ef][0-9]{2}", k)
        index = int(k[2:]) + (46 if k.startswith("ff") else 0)
        plan[f"fg{index:02d}"] = dict(parent=k, article=entry["article"], extra=k in extra.get("choices", {}))
    assert len(plan) == len(choices)
    files = ["folio_boundary.py", "folio_supplement.py", "acl_stage.py", "gold.py", "grade.py"]
    receipt = pin(out/"plan.json", dict(choices=plan, primary=sha(primary/"plan.json"),
        extra=sha(supplement/"plan.json") if supplement else None,
        inputs={name: sha(Path(__file__).with_name(name)) for name in files},
        arms=list(ARMS), cap=8, question="Ordered glyphs; same scoring, separate denominator."))
    print("Pinned", len(plan), receipt, flush=True)
    for key, entry in plan.items():
        file = out/"prepared"/(key+".json")
        if not file.exists():
            src = supplement if entry["extra"] else primary
            files = [src/"download"/entry["parent"]/f"v{i}.pdf" for i in (1, 2)]
            if all(p.is_file() and sha(p) == read(p.with_suffix(".json")).get("sha256") for p in files):
                result = reference(key, files)
            else:
                result = {"status": "missing"}
            pin(file, result)
        result = read(file)
        print(key, result["status"], result.get("n", 0), flush=True)
        gc.collect()
        st.fitz.TOOLS.store_shrink(80)


if __name__ == "__main__":
    main(*(Path(p).resolve() for p in sys.argv[1:]))
