"""Additional fictional development checks for morphology, compound and page-box guards.
Run with PF_LAB set to a fresh directory. All visible text is synthetic.
"""
from folio_wrap_controls import base, pin, fitz, st, compact

tests = {
    "family": ["improve", "arrange", "establish", "encourage", "reverse", "no_stem",
               "no_peer", "no_sibling", "no_suffix", "different_sibling", "capitalized",
               "other_compound", "other_sign", "no_overlap", "change_in_wing", "two_copies"],
    "compound": ["retained", "missing_copy", "closed_word", "new_number", "real_dash"],
    "paper": ["minor_extent", "new_origin", "new_unit", "large_change", "changed_header"],
}
allows = {"improve", "arrange", "establish", "encourage", "reverse", "retained", "minor_extent"}


def render(mode, case, revised):
    altered = case if revised else ""
    title = "2.3 Museum records" if altered != "changed_header" else "3.1 Museum records"
    stem = case if case in ("improve", "arrange", "establish", "encourage") else "improve"
    past = stem + ("d" if stem.endswith("e") else "ed")
    proof = f"The curators tried to {stem} the exhibit and {past} the display."
    if case == "no_stem":
        proof = f"The curators {past} the display on the first floor."
    if case == "no_sibling":
        proof = f"The curators planned to {stem} the display."
    if altered == "no_peer":
        proof = "The original drawing was kept in the museum archive."
    if altered == "different_sibling":
        proof = proof.replace(past, stem+"s")
    if case == "capitalized":
        proof = proof.upper()
    extra = "An older collection was also included in the catalogue."
    if case == "other_compound":
        extra += " See improve-ment."
    if case == "other_sign" and not revised:
        extra += " See IMPROVE-MENT."
    cut = revised if case == "reverse" else not revised
    if mode == "compound":
        proof = "Items from a separate field-survey register were included."
        if case == "missing_copy" and not revised:
            proof = "The survey was conducted during the winter of the previous year."
        if case == "closed_word":
            extra += " See fieldsurvey."
        word = "field-\nsurvey" if cut else "field-survey"
        if case == "real_dash":
            word = "infor-\nmation" if cut else "infor-mation"
    elif mode == "paper":
        proof = "The information desk in the museum is open throughout the week."
        word = "infor-\nmation" if cut else "informa-\ntion"
    else:
        suffix = "land" if case == "no_suffix" else "ment"
        word = stem+("-\n" if cut else "")+suffix
    prior = "Several historians provided detailed accounts of the visit to the museum."
    if altered == "change_in_wing":
        prior = prior.replace("provided", "rejected")
    if altered == "new_number":
        prior = prior.replace("Several", "Eleven")
    before = "The comparison of the two prints showed a remarkable "
    after = " in the record of the new exhibition materials."
    if altered == "no_overlap":
        after = after.replace("new", "old")
    if altered == "new_number":
        after = after.replace("the record", "3 records")
    selected = "two prints showed a remarkable " + word + " in the record"
    if mode == "compound":
        selected = word.split("-")[-1].lstrip() + " in the record of the new"
    if mode == "paper":
        selected = word[word.index("ma"):] + " in the record of the new"
    lines = [
        title, proof, extra,
        "A town council provided the necessary funds for the renovation project.",
        "All letters and handwritten records are available to museum visitors.", prior,
        before + word + (after if "\n" in word else "\n" + after.lstrip()),
        "Another impression was placed in storage near the local post office.",
        "These documents can be seen only during the advertised opening times.",
        "No other example from the period has yet been given to the museum.",
        "The office of the museum supplied the catalogue to independent readers.",
    ]
    body = "\n".join(lines).splitlines()
    width = {"minor_extent": 612.12, "large_change": 635}.get(altered, 612)
    with fitz.open() as pdf:
        for _ in range(2 if altered == "two_copies" else 1):
            p = pdf.new_page(width=width, height=792)
            for row, text in enumerate(body):
                assert 60 + fitz.get_text_length(text, fontname="cour", fontsize=10) < width-20
                p.insert_text((60, 80+16*row), text, fontname="cour", fontsize=10)
            if altered == "new_origin":
                p.set_cropbox(fitz.Rect(1, 0, width, 792))
            if altered == "new_unit":
                pdf.xref_set_key(p.xref, "UserUnit", "1.1")
        blob = pdf.tobytes(no_new_id=True, garbage=3, deflate=True)
    with fitz.open(stream=blob, filetype="pdf") as pdf:
        assert all(p.get_text().splitlines() == body for p in pdf)
        if revised and case not in allows:
            return blob, [], []
        index = st.Index(pdf)
        target = compact(selected)
        t = index.pages[0][0]
        assert t.count(target) == 1, case
        start = t.index(target)
        points, geometry = index.point(0, start, start+len(target))
        return blob, points, geometry


def build(key, mode, case):
    a, before, quad = render(mode, case, False)
    b, after, _ = render(mode, case, True)
    accept = case in allows
    group = "veto" if not accept else ("printed" if mode == "compound" else "joined")
    item = dict(source=0, before=before, page=0 if accept else None, after=after,
                literal=mode=="compound", kind=group, stratum=mode+"-"+case)
    with fitz.open(stream=a, filetype="pdf") as old:
        marked = st.annotate(old, [(item,quad)])
    folder = base/"pairs"/key
    inputs = [pin(folder/"old.pdf", marked),pin(folder/"new.pdf", b)]
    seal = dict(n=1, input_sha256=inputs, gold=pin(folder/"truth.json", {"case-0001":item}),
                personal=False, group="check", split="hold", kind={group:1})
    return dict(test=item["stratum"], expect="support" if accept else "defer",
                lock=pin(folder/"lock.json", seal))


if __name__ == "__main__":
    pairs = [(mode,c) for mode,cases in tests.items() for c in cases]
    index = {f"py{i:03d}":build(f"py{i:03d}", mode, c) for i,(mode,c) in enumerate(pairs,1)}
    print(len(index), "artificial pairs", pin(base/"controls.json", index))
