"""Physical checks independent of PageFerry's extracted lines and candidates.

The observer is deliberately narrow. It uses physical page and vertical
order in the published PDFs. It can see a report followed by an author
response, not determine which sentence the reader intended. Only use it
after checking input, export and manifest hashes for the numbered tests.
"""
from bisect import bisect_right
import re

from folio_termresults import read


def boundary(line):
    words = " ".join(line.casefold().split()).rstrip(":：").strip()
    if words in {"author response", "author reply", "authors' response",
                 "authors’ response", "response to reviewers", "response to the reviewers",
                 "point-by-point response", "rebuttal", "response by the authors",
                 "作者回复", "作者回应", "回复审稿人"}:
        return "answer"
    if words in {"recommendations for the authors", "recommendations for authors",
                 "recommendations to the authors"}:
        return "advice"
    if re.fullmatch(r"(?:reviewer|referee)\s*#?\s*\d{1,2}\s*"
                    r"(?:\(\s*(?:public reviews?|recommendations for the authors)\s*\))?", words):
        return "number"
    return None


def outline(path):
    import fitz
    cues = []
    with fitz.open(path) as pdf:
        for page in pdf:
            for block in page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"]:
                for line in block.get("lines", []):
                    text = "".join(segment["text"] for segment in line["spans"])
                    tag = boundary(text) if len(text) <= 92 else None
                    if tag:
                        cues.append((page.number, round(line["bbox"][1], 2), tag))
    positions, roles = [], []
    current = None
    for page, y, kind in sorted(cues):
        if kind != "number":
            current = kind
        elif current is None:
            current = "report"
        positions.append((page, y))
        roles.append(current)
    return positions, roles


def locations(path, cues):
    """Numbered highlight starts only. A continuation has no note body."""
    import fitz
    positions, roles = cues
    by_note = {}
    if path.is_file():
        with fitz.open(path) as pdf:
            for page in pdf:
                for annot in page.annots():
                    note = annot.info.get("content", "").strip()
                    if not re.fullmatch("case-[0-9]{4}", note):
                        continue
                    assert note not in by_note and annot.type[1] == "Highlight"
                    tip = annot.vertices[0][1] + 1.5 if annot.vertices else annot.rect[1]
                    slot = bisect_right(positions, (page.number, round(tip, 2)))
                    by_note[note] = roles[slot-1] if slot else None
    return by_note


def incoming(source, target, keys, codes):
    assert set(target) == {k for k, v in zip(keys, codes, strict=True) if v != "."}
    return [i for i, k in enumerate(keys, 1)
            if source[k] == "report" and target.get(k) == "answer"]


def observe(pair, files, row):
    old = pair / "old.pdf"
    keys = sorted(read(pair / "truth.json"))
    source = locations(old, outline(old))
    assert sorted(source) == keys
    headings = outline(pair / "new.pdf")
    for method, folder in files.items():
        for extra, filename in (("", "raw.pdf"), ("All", "suggested.pdf")):
            target = locations(folder / filename, headings)
            code = method + extra
            notes = incoming(source, target, keys, row[code])
            if notes:
                row[code+"IntoReply"] = notes
    # The application reason is recorded separately. It never decides
    # whether the independent physical observer counts a transition.
    positions = read(files["trial"] / "positions.json")
    reasons = {item["note"]: item["reason"] for item in positions}
    assert sorted(reasons) == keys and len(positions) == len(keys)
    pending = [i for i, k in enumerate(keys, 1) if reasons[k] == "review_context"]
    if pending:
        assert all(row["trial"][i-1] == "." for i in pending)
        row["review"] = pending


def check_first_choices(pair, files, row):
    """Second reader for all three accept-first copies of isolated words.

    folio_termresults.compare already checks the input and three automatic
    exports. This check includes missing and wrong placements too.
    """
    import fitz
    import grade
    from folio_pdfium import readback
    truth = read(pair / "truth.json")
    with fitz.open(pair / "new.pdf") as doc:
        for method, folder in files.items():
            path = folder / "suggested.pdf"
            codes = row[method+"All"]
            if not path.is_file():
                assert set(codes) == {"."}
                continue
            glyphs, texts = readback(grade, doc, path, truth, "after")
            for primary, other, letters in zip(codes, glyphs, texts, strict=True):
                assert (primary == "=") == (other == "="), (path, primary, other)
                assert (primary == ".") == (other == ".")
                if other == "=":
                    assert letters != "!", path
