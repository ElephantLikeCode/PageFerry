"""Repeat the nine original line-wrap checks one note at a time.

PF_LAB points at a fresh output folder. Pass the prepared fifth-batch
root(s) on the command line. Keep the resulting PDFs out of the repository.
Run folio_compare.py --folio-only (or --gamma-only on loopback) afterwards.
"""
from pathlib import Path
import sys
from folio_compare import base, pin, read, sha, fitz

PICKS = [("fd04", 21), ("fd04", 28), ("fd15", 16), ("fd15", 19), ("fd16", 7),
         ("fd19", 26), ("fd27", 25), ("fd28", 29), ("fd28", 32)]


def isolate(folder, order, pair, i):
    before = read(folder / "lock.json")
    assert before["personal"] is False and before["group"] == "edition"
    assert sha(folder / "truth.json") == before["gold"]
    assert [sha(folder / s) for s in ("old.pdf", "new.pdf")] == before["input_sha256"]
    key = "case-%04d" % i
    label = read(folder / "truth.json")[key]
    assert label["kind"] == "joined"
    # Keep the original object and QuadPoints, anonymize its sequence
    # number and remove all its neighbours. No new selection boxes.
    vertices = None
    with fitz.open(folder / "old.pdf") as d:
        for page in d:
            for xref in [a.xref for a in page.annots()]:
                a = page.load_annot(xref)
                assert a.type[1] == "Highlight" and a.info["title"] == "Reader"
                if a.info["content"] != key:
                    page.delete_annot(a)
                    continue
                assert vertices is None and label["source"] == page.number
                vertices = a.vertices
                d.xref_set_key(xref, "NM", fitz.get_pdf_str("paper-case-0001"))
                d.xref_set_key(xref, "Contents", fitz.get_pdf_str("case-0001"))
        raw = d.tobytes(garbage=3, deflate=True, no_new_id=True)
    with fitz.open(stream=raw, filetype="pdf") as d:
        found = [(p.number, a.info["content"], a.vertices) for p in d for a in p.annots()]
        assert vertices and found == [(label["source"], "case-0001", vertices)]
    name = "fc%03d" % order
    dest = base / "pairs" / name
    lock = dict(before, n=1, kind={"joined": 1},
                gold=pin(dest / "truth.json", {"case-0001": label}),
                input_sha256=[pin(dest / "old.pdf", raw),
                              pin(dest / "new.pdf", (folder / "new.pdf").read_bytes())])
    return name, dict(lock=pin(dest / "lock.json", lock), source=pair, note=i,
                      reference=sha(folder / "lock.json"))


if __name__ == "__main__":
    assert fitz.VersionBind == "1.26.5"
    cases = {}
    for n, (paper, index) in enumerate(PICKS, 1):
        paths = [Path(p).resolve() / "pairs" / paper for p in sys.argv[1:]]
        source, = (p for p in paths if (p / "lock.json").is_file())
        key, item = isolate(source, n, paper, index)
        cases[key] = item
    print(len(cases), pin(base / "controls.json", cases))
