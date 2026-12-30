"""Fictional running-head checks. Use a separate PF_LAB per study arm.

Every selected range is defined in the fixture before any reader runs.
Veto cases require a reader decision, even where the quote would still fit.
"""
from folio_wrap_controls import base, pin, fitz, st, compact


support = ["right", "left", "parity", "back", "turn", "journal"]
guards = [
    "center", "body", "too_close", "larger", "overlap", "missing", "out_of_step",
    "drift", "wrong_leaf", "label_above", "extra_note", "different_journal", "crop",
    "changed_section", "new_number", "negated", "duplicate", "selection_edited",
]
quote = "the original outline of the west window"


def make(case, revised):
    more = revised != (case == "back")
    old, extra = (9, 2) if case in ("turn", "journal") else (5, 1)
    size = old + 4 + extra * int(more)
    chosen = old + extra * int(more)
    altered = case if revised else ""
    with fitz.open() as book:
        for k in range(1, size + 1):
            page = book.new_page(width=612, height=792)
            title = "WINTER RECORDS OF THE HISTORICAL SOCIETY"
            if altered == "different_journal":
                title = "SUMMER RECORDS OF THE HISTORICAL SOCIETY"
            label = str(k)
            if k == chosen - 1 and altered == "out_of_step":
                label = str(k-1)
            if k == chosen and altered == "wrong_leaf":
                label = str(k+3)
            y = 36
            if altered == "body":
                y = 162
            if altered == "too_close":
                y = 65
            right = not (case == "left" or (case == "parity" and k % 2 == 0))
            x = 558 - 6*len(label) if right else 54
            if case == "center":
                x = 300
            if altered == "drift" and k == chosen+1:
                x -= 12
            if not (altered == "missing" and k == chosen+2):
                page.insert_text((x, y), label, fontname="cour",
                                 fontsize=22 if altered == "larger" else 10)
            if case in ("journal", "different_journal"):
                page.insert_text((160, y), title, fontname="cour", fontsize=10)
            if altered == "overlap":
                page.insert_text((504, y), "ADDENDUM", fontname="cour", fontsize=10)
            if altered == "extra_note" and k == chosen+1:
                page.insert_text((220, y), "WITH CORRECTIONS", fontname="cour", fontsize=10)
            if altered == "label_above":
                page.insert_text((180, 22), "PLATE LABEL", fontname="cour", fontsize=10)
            if altered == "crop" and k == chosen+2:
                page.set_cropbox(fitz.Rect(0, 0, 600, 792))
            focus = k == chosen or (altered == "duplicate" and k == chosen+1)
            if focus:
                lines = [
                    "3.2 Western elevation",
                    "The survey committee visited the old house at the beginning of spring.",
                    "A set of watercolour drawings had been donated by the previous owners.",
                    "The north facade was also recorded by the local historical society.",
                    "The curator identified nine drawings from the winter expedition.",
                    "The measurements were considered reliable by the survey committee.",
                    "One of the maps shows " + quote + " in pencil.",
                    "This was the only opening which remained untouched during the repairs.",
                    "The same details appear in a second album of photographs at the library.",
                    "An illustrated report is available on the upper floor of the museum.",
                    "The last inspection took place before the storm in early October.",
                    "These notes will accompany the plates in the forthcoming catalogue.",
                ]
                if altered == "changed_section":
                    lines[0] = "3.3 Eastern elevation"
                if altered == "new_number":
                    lines[4] = lines[4].replace("nine", "eleven")
                if altered == "negated":
                    lines[5] = lines[5].replace("were", "were not")
                if altered == "selection_edited":
                    lines[6] = lines[6].replace("west", "east")
            else:
                lines = [
                    f"Record {k} in the local collection lists exhibit {v} from the autumn show."
                    for v in range(9)
                ]
            for i, line in enumerate(lines):
                assert fitz.get_text_length(line, fontname="cour", fontsize=10) < 494
                page.insert_text((54, (200 if altered == "body" else 72) + i*16), line,
                                 fontname="cour", fontsize=10)
        data = book.tobytes(no_new_id=True, garbage=3, deflate=True)
    with fitz.open(stream=data, filetype="pdf") as book:
        if revised and case in guards:
            return data, chosen-1, [], []
        index = st.Index(book)
        key = compact(quote)
        text = index.pages[0][chosen-1]
        assert text.count(key) == 1
        a = text.index(key)
        pts, geo = index.point(chosen-1, a, a+len(key))
        return data, chosen-1, pts, geo


def build(key, case):
    a, i, before, quad = make(case, False)
    b, j, after, _ = make(case, True)
    positive = case in support
    kind = "printed" if positive else "veto"
    spec = dict(source=i, before=before, page=j if positive else None, after=after,
                literal=True, kind=kind, stratum="top-"+case)
    out = base/"pairs"/key
    with fitz.open(stream=a, filetype="pdf") as old:
        marked = st.annotate(old, [(spec, quad)])
    inputs = [pin(out/"old.pdf", marked), pin(out/"new.pdf", b)]
    lock = dict(n=1, input_sha256=inputs, gold=pin(out/"truth.json", {"case-0001": spec}),
                personal=False, group="check", split="hold", kind={kind: 1})
    return dict(test=case, expect="support" if positive else "defer", lock=pin(out/"lock.json", lock))


if __name__ == "__main__":
    cases = {f"pz{i:03d}":build(f"pz{i:03d}", name)
             for i, name in enumerate(support+guards, 1)}
    print("Header checks", len(cases), pin(base/"controls.json", cases))
