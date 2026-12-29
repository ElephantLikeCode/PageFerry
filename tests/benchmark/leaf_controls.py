"""Synthetic first sheets. Check review policy, not semantic ground truth.

Run with PF_LAB set to a fresh output directory. Keep this suite separate
from public-document sample sizes. One highlight per independent PDF pair.
"""

from folio_controls import base, body, fitz, line, pin, point, st

accept = ("comma", "same_year", "ordinal", "moved_base", "range_only")
reject = ("wrong_suffix", "changed_meeting", "other_volume", "other_year", "other_day",
          "bad_day", "changed_rights", "disagreement", "extra_year", "other_title",
          "adjacent_negation", "adjacent_quantity", "other_author", "distant_change",
          "duplicate_frame", "wrong_first", "wrong_last", "different_extent", "reordered")


def document(case, revised):
    what = case if revised else None
    first = 670 if what == "moved_base" else 410
    length = 12 if revised else 10
    year = case in ("comma", "same_year", "disagreement", "extra_year")
    name = ("2024 Symposium on Historic Manuscripts" if year else
            "32nd Annual Meeting of the Book Society (Volume 3: Notes)")
    last = first + length - 1 + int(what == "different_extent")
    title = f"Proceedings of the {name}, pages {first}-{last}"
    when = "May 28 - June 1, 2024 ©2024 Historical Society"
    if revised and what != "range_only":
        when = ("May 28-June 1, 2024, ©2024 Historical Society" if what == "comma" else
                "May 28-June 1, 2024, 2024 © 2024 Historical Society")
    heading = "A catalogue of maritime maps and related engravings"
    lines = list(body)
    assert lines[8] == line
    lines[7] = "The archivists classified 35 charts and checked their dates of publication."
    if what == "wrong_suffix":
        title = title.replace("32nd", "32th")
    if what == "changed_meeting":
        title = title.replace("32nd", "33rd")
    if what == "other_volume":
        title = title.replace("Volume 3", "Volume 4")
    if what == "other_year":
        when = when.replace("2024", "2025")
    if what == "other_day":
        when = when.replace("June 1", "June 2")
    if what == "bad_day":
        when = when.replace("May 28", "May 32")
    if what == "changed_rights":
        when = when.replace("Historical", "Archives")
    if what == "disagreement":
        when = when.replace("2024, 2024", "2023, 2024")
    if what == "extra_year":
        when = when.replace("2024, 2024", "2024, 2024, 2024")
    if what == "other_title":
        heading = heading.replace("catalogue", "selection")
    if what == "adjacent_negation":
        lines[7] = lines[7].replace("classified", "did not classify")
    if what == "adjacent_quantity":
        lines[7] = lines[7].replace("35", "53")
    if what == "other_author":
        lines[0] = "A description by another author was added to the updated catalogue."
    if what == "distant_change":
        lines[-1] = "These notes have been withdrawn after a new reading of the source."
    if what == "reordered":
        lines[1], lines[2] = lines[2], lines[1]
    with fitz.open() as doc:
        for i in range(length):
            page = doc.new_page(width=612, height=792)
            if not i:
                for j, value in enumerate((title, when, heading)):
                    page.insert_text((54, 51+17*j), value, fontsize=8)
            content = lines.copy()
            if i and not (i == 3 and what == "duplicate_frame"):
                content[8] = f"Record {i} describes a different map in the collection."
            for j, value in enumerate(content):
                page.insert_text((54, 115+15*j), value, fontname="cour", fontsize=9)
            offset = int((i == 1 and what == "wrong_first") or
                         (i == length-2 and what == "wrong_last"))
            page.insert_text((300, 757), str(first+i+offset), fontsize=10)
        assert doc[0].get_text().splitlines()[:3] == [title, when, heading]
        assert sum(p.get_text().count(line) for p in doc) == 1 + (what == "duplicate_frame")
        return doc.tobytes(garbage=3, deflate=True, no_new_id=True)


def build(key, case):
    old, new = [document(case, side) for side in (False, True)]
    with fitz.open(stream=old, filetype="pdf") as a, fitz.open(stream=new, filetype="pdf") as b:
        before, geometry = point(st.Index(a), 0)
        after, _ = point(st.Index(b), 0)
        allow = case in accept
        item = dict(source=0, before=before, literal=True, stratum="leaf-"+case,
                    page=0 if allow else None, after=after if allow else [],
                    kind="printed" if allow else "veto")
        data = st.annotate(a, [(item, geometry)])
    out = base / "pairs" / key
    hashes = [pin(out/"old.pdf", data), pin(out/"new.pdf", new)]
    lock = dict(n=1, input_sha256=hashes, gold=pin(out/"truth.json", {"case-0001": item}),
                personal=False, group="check", split="hold", kind={item["kind"]: 1})
    return dict(stratum=item["stratum"], expected="exact" if allow else "hold",
                lock=pin(out/"lock.json", lock))


if __name__ == "__main__":
    cases = {f"pl{i:03d}": build(f"pl{i:03d}", test)
             for i, test in enumerate(accept + reject, 1)}
    print(len(cases), pin(base/"controls.json", cases))
