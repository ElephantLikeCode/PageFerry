"""Four-way, within-highlight metadata and glyph regression.

Use a new PF_LAB, separate from the ordinary benchmark. Prepare from
the registered fifth-batch folders. Old and new texts never leave this
machine. The optional Gamma comparison uses a loopback service only.
"""
from pathlib import Path
import argparse
import subprocess
from collections import Counter, defaultdict

from folio_compare import base, here, root, fitz, pin, sha, read, grade
from folio_solitary import PICKS

ORIGINALS = {
    "fd04": "4be0f77ff644fc9b87994800439fd418ab628c3bb5297fd2c3e000b6cde5a9da",
    "fd15": "f659d1b0d23f9a252ad501f0a2ba118cc1297fad9f2afb95f3387898b1a2bc4f",
    "fd16": "58d19df0a0583dda6b4473c51c946a3a37955fdbf75f4eed0093b65a85c6e8bc",
    "fd19": "d44c076727abaabf089384f965e1b68f8ccddb630aed4ac285e09240275462ce",
    "fd27": "649cc9cd8069fc58dbaaba2fa0db2ccdaff4fb4015d61576fe8164f965b4d965",
    "fd28": "ba472599c88b61900c6ed04fb69b3684d5ff61bfdd66469959c209e7d2c6fcf6",
}
TYPES = ("Highlight", "Underline", "StrikeOut", "Squiggly")
PALETTE = ((0.95, 0.78, 0.16), (0.10, 0.51, 0.42), (0.22, 0.36, 0.75))
AUTHOR = "校读员"
LINE_QA = "1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1"
LOCK = "0c217eb8d9bf0563b1b658a67d88f4c8b50ea46b300796e6706fd9572961d72f"


def expected(key, turn):
    number = int(key[-4:])
    return (TYPES[(number + turn) % 4], PALETTE[number % 3],
            (0.5, 0.75)[number % 2], key + " · 核对 α 与 β 的差别 (A & B)")


def attributes(a, key, turn):
    kind, rgb, alpha, text = expected(key, turn)
    color = a.colors.get("stroke") or []
    actual = a.info.get("content", "")
    return dict(style=a.type[1] == kind, note=actual == text, contains=text in actual,
                author=a.info.get("title") == AUTHOR,
                color=len(color) == 3 and max(abs(x-y) for x, y in zip(rgb, color)) <= 1/255,
                alpha=abs(alpha - a.opacity) <= 1/255)


def rotated(src, turn, truth):
    # Keep the actual /QuadPoints, regenerate the appearance for each mark.
    coords = {}
    with fitz.open(src) as doc:
        for i in range(len(doc)):
            page = doc[i]
            refs = [a.xref for a in page.annots()]
            for xref in refs:
                a = page.load_annot(xref)
                key = a.info["content"]
                assert key in truth and key not in coords and a.type[1] == "Highlight"
                assert a.info["title"] == "Reader" and truth[key]["source"] == i
                coords[key] = (i, a.vertices)
                kind, _, _, text = expected(key, turn)
                doc.xref_set_key(xref, "Subtype", "/" + kind)
                doc.xref_set_key(xref, "T", fitz.get_pdf_str(AUTHOR))
                doc.xref_set_key(xref, "Contents", fitz.get_pdf_str(text))
            if refs:
                page = doc.reload_page(page)
            for xref in refs:
                a = page.load_annot(xref)
                key = grade.annotation_key(a.info["content"])
                _, rgb, alpha, _ = expected(key, turn)
                a.set_colors(stroke=rgb)
                a.set_opacity(alpha)
                a.update()
        data = doc.tobytes(garbage=3, deflate=True, no_new_id=True)
    assert coords.keys() == truth.keys()
    with fitz.open(stream=data, filetype="pdf") as doc:
        for page in doc:
            for a in page.annots():
                key = grade.annotation_key(a.info["content"])
                assert coords.pop(key) == (page.number, a.vertices)
                assert all(attributes(a, key, turn).values())
                assert any(a.get_pixmap(alpha=True).samples[3::4])
    assert not coords
    return data


def prepare(folders):
    pairs = {}
    for name, digest in ORIGINALS.items():
        choice, = (x / "pairs" / name for x in folders if (x / "pairs" / name / "lock.json").is_file())
        assert sha(choice / "lock.json") == digest
        label = read(choice / "lock.json")
        assert label["personal"] is False and label["group"] == "edition"
        assert sha(choice / "truth.json") == label["gold"]
        assert label["input_sha256"] == [sha(choice / f) for f in ("old.pdf", "new.pdf")]
        truth = read(choice / "truth.json")
        assert label["n"] == len(truth)
        dest = base / "inputs" / name
        hashes = []
        for turn in range(4):
            src = rotated(choice / "old.pdf", turn, truth)
            hashes.append(pin(dest / f"old{turn}.pdf", src))
        pairs[name] = dict(old=hashes, new=pin(dest / "new.pdf", (choice / "new.pdf").read_bytes()),
                           targets=pin(dest / "truth.json", truth), n=len(truth))
        print("prepared", name, len(truth), flush=True)
    print("seal", pin(base / "inputs.json", pairs))


def frozen():
    assert sha(base / "inputs.json") == "09dae600286e557ee378b7c1f2a9ac806f187d576b7b147cbb5a06155f9b8fc0"
    assert sha(here / "folio-column-lock.json") == LOCK
    lock = read(here / "folio-column-lock.json")
    assert sha(here / "grade.py") == lock["grade"]
    assert sha(here / "match.mjs") == lock["runner"]
    assert fitz.VersionBind == "1.26.5"
    return read(base / "inputs.json"), lock


def verify_input(name, turn, row):
    folder = base / "inputs" / name
    old, new = folder / f"old{turn}.pdf", folder / "new.pdf"
    assert sha(old) == row["old"][turn] and sha(new) == row["new"]
    assert sha(folder / "truth.json") == row["targets"]
    return old, new


def run(method):
    pairs, lock = frozen()
    if method == "gamma":
        import gamma_local
        from gamma_review import Client, solve
        assert gamma_local.SERVER == "http://127.0.0.1:19041"
    else:
        html = root / "qa" / ("PageFerry-Marks.html" if method == "lines" else "PageFerry-Folio.html")
        assert sha(html) == (LINE_QA if method == "lines" else lock["qa"])
    for turn in range(4):
        # Repeating one target in a Gamma batch can elicit HTTP 409.
        # Each balanced batch includes each destination exactly once.
        client = None
        for name, row in pairs.items():
            old, new = verify_input(name, turn, row)
            path = base / method / str(turn) / name
            if (path / "run.json").exists():
                assert read(path / "run.json")["ok"]
                continue
            if method == "gamma" and client is None:
                client = Client()
            path.mkdir(parents=True, exist_ok=True)
            assert not list(path.iterdir())
            run = dict(tool=method, inputs=[sha(old), sha(new)], turn=turn, paper=name, ok=False)
            try:
                if method == "gamma":
                    _, rows, flags = solve(old, new, name, path, client)
                    pin(path / "states.json", dict(Counter(flags.values())))
                else:
                    run["qa"] = sha(html)
                    subprocess.run(["node", here / "match.mjs", html, old, new, path],
                                   timeout=400, check=True)
                run["ok"] = True
            except Exception as error:
                run.update(error=type(error).__name__, code=getattr(error, "code", None))
                raise
            finally:
                run["files"] = {p.name: sha(p) for p in path.iterdir() if p.is_file()}
                pin(path / "run.json", run)
            print(method, turn, name, run["ok"], flush=True)


def measure(file, ref, truth, turn, cache, name):
    records, rows = defaultdict(list), []
    with fitz.open(file) as out:
        assert len(out) == len(ref)
        for page in out:
            target = ref[page.number]
            assert page.get_text() == target.get_text()
            for a in page.annots():
                key = grade.annotation_key(a.info.get("content", ""))
                if key not in truth:
                    # The target may already have its own markup.
                    continue
                vert = a.vertices
                if vert and len(vert) % 4 == 0 and a.type[1] in TYPES:
                    pos = grade.location(key, ref, cache, page.number, grade.rects(a))
                else:
                    pos = (-1, [])
                records[key].append((pos, attributes(a, key, turn), a.type[1]))
    for key, label in truth.items():
        i = int(key[-4:])
        kind = expected(key, turn)[0]
        found = records[key]
        loc, attrs, actual = found[0] if len(found) == 1 else (None, {}, None)
        known = label["kind"] in ("printed", "joined")
        result = grade.evaluate("style", label, loc, "default", nout=len(found),
                                multiple=len(found) > 1)["result"]
        rows.append(dict(source=name, i=i, turn=turn, kind=kind, actual=actual, known=known,
                         result=result if known else "present" if found else "absent",
                         group=label["kind"], original=(name, i) in PICKS, **attrs))
    return rows


def measure_all(method):
    pairs, lock = frozen()
    grouped = {"raw": [], "suggested": []}
    for name, row in pairs.items():
        ref = base / "inputs" / name
        truth = read(ref / "truth.json")
        with fitz.open(ref / "new.pdf") as doc:
            cache = {}
            for turn in range(4):
                old, new = verify_input(name, turn, row)
                path = base / method / str(turn) / name
                run = read(path / "run.json")
                assert run["ok"] and run["inputs"] == [sha(old), sha(new)]
                assert run["turn"] == turn and run["paper"] == name and run["tool"] == method
                if method != "gamma":
                    assert run["qa"] == (LINE_QA if method == "lines" else lock["qa"])
                for mode in grouped:
                    file = path / (mode + ".pdf")
                    assert sha(file) == run["files"][file.name]
                    grouped[mode].extend(measure(file, doc, truth, turn, cache, name))
        print(method, name, len(truth), flush=True)
        fitz.TOOLS.store_shrink(100)
    return grouped


def describe(rows):
    result = Counter(t["result"] for t in rows if t["known"])
    styles = Counter(t["actual"] for t in rows if t["actual"])
    single = [t for t in rows if t["actual"]]
    meta = {k:sum(t[k] for t in single)
            for k in ("style", "note", "contains", "author", "alpha", "color")}
    faithful = sum(t["result"] == "exact" and t["style"] and t["note"] for t in rows)
    return dict(n=len(rows), located=sum(result.values()), positions=dict(result),
                faithful=faithful, copies=len(single), styles=dict(styles), **meta)


def grade_styles(method):
    grouped = measure_all(method)
    entire = {}
    for mode, records in grouped.items():
        one = {}
        for kind in TYPES:
            rows = [t for t in records if t["kind"] == kind]
            assert len(rows) == len({(t["source"], t["i"]) for t in rows}) == 351
            original = [t for t in rows if t["original"]]
            assert len(original) == len(PICKS)
            one[kind] = dict(all=describe(rows), nine=describe(original))
            print(mode, kind, one[kind]["all"], flush=True)
        entire[mode] = one
    pin(base / ("details-" + method + ".json"), grouped)
    print(method, pin(base / ("summary-" + method + ".json"), entire))


if __name__ == "__main__":
    assert fitz.VersionBind == "1.26.5"
    cli = argparse.ArgumentParser(description=__doc__)
    action = cli.add_mutually_exclusive_group(required=True)
    action.add_argument("--prepare", type=Path, nargs="+")
    action.add_argument("--run", choices=("folio", "gamma", "lines"))
    action.add_argument("--grade", choices=("folio", "gamma", "lines"))
    args = cli.parse_args()
    if args.prepare:
        prepare(args.prepare)
    elif args.run:
        run(args.run)
    elif args.grade:
        grade_styles(args.grade)
