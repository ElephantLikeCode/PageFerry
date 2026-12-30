"""Fictional highlights for the line-wrap experiment. No network or reader files.

Support cases have independently specified endpoints. For the guard cases
we require abstention, even when some printed glyphs still match. These are
policy checks, not claims that a particular PDF reader made an error.
"""
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import acl_fetch
base = acl_fetch.base = Path(os.environ["PF_LAB"]).resolve()
from acl_fetch import pin
import acl_stage as st
from acl_stage import compact, fitz

assert fitz.VersionBind == "1.26.5"
# Positive: a selection can actually *gain* a dash at an interior position.
support = [
    "moving_cut", "reverse_cut", "join", "split", "whole",
    "before_cut", "after_cut", "narrow", "multiple",
]
guard = [
    "no_witness", "only_in_target", "explicit_compound", "wrong_column",
    "different_owner", "new_digit", "negated", "new_word_boundary",
    "new_case", "literal_dash", "repeated", "prefix", "number",
    "old_explicit", "removed", "different_suffix", "different_prefix",
    "changed_context", "edge_dash", "repeated_across_page",
]


def page(case, revised):
    label = "2.3 Archive notes"
    old, new = "infor-\nmation", "informa-\ntion"
    word = "information"
    if case == "reverse_cut":
        old, new = new, old
    if case in ("join", "whole", "multiple"):
        new = word
    if case == "split":
        old = word
    if case == "literal_dash":
        new = "infor-mation"
    if case == "prefix":
        word, old, new = "recreation", "re-\ncreation", "recre-\nation"
    if case == "number":
        word, old, new = "limits", "10-\n12", "1012"
    token = new if revised else old
    catalog = f"A separate entry for {word} appears in the index."
    if case == "no_witness" or case == "only_in_target" and not revised:
        catalog = "An entry for another museum appears at the end of the index."
    if case == ("explicit_compound" if revised else "old_explicit"):
        catalog += " See infor-mation."
    preface = "Copies of these reports should contain the same "
    phrase = " about each session as the original minutes."
    following = "All changes must be reported to the office within 20 working days."
    if case == "multiple" and not revised:
        following = following.replace("reported", "repor-\nted")
    if revised:
        if case == "different_owner":
            label = "2.4 Archive notes"
        if case == "new_digit":
            phrase = phrase.replace("each", "each of 3")
        if case == "negated":
            preface = preface.replace("should", "should not")
        if case == "new_word_boundary":
            phrase = phrase.replace("each session", "eachsession")
        if case == "new_case":
            phrase = phrase.replace("session", "Session")
        if case == "different_suffix":
            token = "informa-\ntive"
        if case == "different_prefix":
            token = "defor-\nmation"
        if case == "changed_context":
            following = following.replace("must be", "must not be")
        if case == "removed":
            token = "notes"
    passage = [
        "The county maintains a collection of handwritten staff reports.",
        preface + token + (phrase if "\n" in token else "\n" + phrase.lstrip()), following,
        "Keep the original letter with the other documents for a year.",
    ]
    body = [
        label, catalog,
        "Details were reported in the first edition of the museum guide.",
        "The director recorded the names of local visitors last spring.",
        *passage,
        "Readers can consult the manuscript register by appointment.",
        "Leave all records in the reading room at the end of the day.",
    ]
    if revised and case == "repeated":
        body.extend(passage)
    if case in ("whole", "join", "split", "multiple", "prefix", "number"):
        quote = token + " about each session"
    elif case == "before_cut":
        quote = "reports should contain"
    elif case == "after_cut":
        quote = "each session as the"
    elif case == "narrow":
        quote = token[token.index("ma"):]
    elif case == "edge_dash":
        quote = token[token.index("-"):] + " about each session"
    elif revised and case in guard:
        quote = None
    else:
        quote = token[token.index("ma"):] + " about each session"
    return "\n".join(body).splitlines(), quote


def render(case, revised):
    lines, quote = page(case, revised)
    with fitz.open() as doc:
        for _ in range(2 if revised and case == "repeated_across_page" else 1):
            p = doc.new_page(width=612, height=792)
            for i, text in enumerate(lines):
                x = 182 if revised and case == "wrong_column" and text.startswith("tion ") else 60
                assert x + fitz.get_text_length(text, fontname="cour", fontsize=10) <= p.rect.x1 - 30
                p.insert_text((x, 80 + i*16), text, fontname="cour", fontsize=10)
        blob = doc.tobytes(no_new_id=True, garbage=3, deflate=True)
    with fitz.open(stream=blob, filetype="pdf") as doc:
        assert all(p.get_text().splitlines() == lines for p in doc)
        book = st.Index(doc)
        if revised and case in guard:
            return blob, [], []
        text, term = book.pages[0][0], compact(quote)
        needle = term + "about" if case == "narrow" else term
        assert text.count(needle) == 1, (case, needle)
        start = text.index(needle)
        points, geometry = book.point(0, start, start+len(term))
        return blob, points, geometry


def stage(key, case):
    old, before, geometry = render(case, False)
    new, after, _ = render(case, True)
    accept = case in support
    item = dict(source=0, before=before, page=0 if accept else None,
                after=after, literal=case in ("before_cut", "after_cut"),
                kind="joined" if accept else "veto", stratum="wrap-"+case)
    with fitz.open(stream=old, filetype="pdf") as source:
        annotated = st.annotate(source, [(item, geometry)])
    root = base / "pairs" / key
    files = [pin(root/"old.pdf", annotated), pin(root/"new.pdf", new)]
    lock = dict(n=1, input_sha256=files, gold=pin(root/"truth.json", {"case-0001": item}),
                personal=False, group="check", split="hold", kind={item["kind"]: 1})
    return dict(test=case, expect="support" if accept else "defer", lock=pin(root/"lock.json", lock))


if __name__ == "__main__":
    index = {f"px{i:03d}": stage(f"px{i:03d}", c) for i, c in enumerate(support + guard, 1)}
    print(len(index), "cases", pin(base/"controls.json", index))
