"""PDF-level controls for the extended print checks. No downloaded documents.

Use PF_LAB=<empty directory>. All IDs, headers and data are synthetic.
Each pair has a single original annotation. "changed context" means
the automatic path must not use our new rule to bypass that change.
The earlier reader can independently accept or reject each of these.
"""
import folio_controls as fixtures
from folio_controls import base, body, fitz, line, pin, point, st

samples = {
    "pagination": ["ordinary", "wrong_year", "wrong_range", "wrong_volume",
                   "wrong_title", "wrong_leaf", "repeated", "negation", "quantity"],
    "calendar": ["ordinary", "other_day", "other_month", "wrong_year",
                 "missing_copyright", "invalid_date", "wrong_title", "wrong_leaf",
                 "negation", "repeated", "quantity"],
    "caption": ["ordinary", "different_id", "acronym", "measurement", "new_label",
                "another_caption", "wrong_leaf", "negation", "repeated", "quantity"],
}


def make(mode, test, revised):
    case = test if revised else ""
    minimum = 358 if revised and mode == "pagination" else 284
    with fitz.open() as doc:
        for i in range(7):
            p = doc.new_page(width=612, height=792)
            volume = "Proceedings of the 2025 Symposium on Conservation and Museum Cataloguing"
            calendar = "July 27 - August 1, 2025 ©2025 Society of Illustrators and Engravers"
            if mode == "calendar" and revised:
                calendar = calendar.replace(" - ", "-")
            title = "A Study of Handwritten Labels in Museum Collections"
            caption = "Table 14: Dated Labels and Image Captions"
            if revised and mode == "caption":
                caption = "Table 14: Dated labels and image captions."
            if case == "wrong_year":
                calendar = calendar.replace("2025", "2026")
            if case == "wrong_volume":
                volume = volume.replace("Museum", "Gallery")
            if case == "wrong_title":
                title = title.replace("Handwritten", "Revised")
            if case == "other_day":
                calendar = calendar.replace("27", "28")
            if case == "other_month":
                calendar = calendar.replace("July", "June")
            if case == "missing_copyright":
                calendar = calendar.split(" ©")[0]
            if test == "invalid_date":
                calendar = calendar.replace("July 27", "June 31")
            if case == "different_id":
                caption = caption.replace("14:", "15:")
            if test == "acronym":
                caption += " US" if not revised else " us"
            if test == "measurement":
                caption += " in mW" if not revised else " in MW"
            if case == "new_label":
                caption = caption.replace("labels", "loans")
            end = minimum + (5 if case == "wrong_range" else 6)
            heading = f"{volume}, pages {minimum}-{end}"
            headings = [caption, "Object and location", "Regional exhibition"] if mode=="caption" else [heading, calendar, title]
            if i == 0:
                for j, label in enumerate(headings):
                    p.insert_text((54, 53+17*j),label,fontsize=9)
            text = body.copy()
            text[7] = "Independent reviewers confirmed the following observation for 75 of the impressions."
            if i != 0 and not (i == 1 and case == "repeated"):
                text[8] = f"Entry number {i+1} in the inventory belongs to a different collection."
            if i == 0 and case == "negation":
                text[7] = text[7].replace("confirmed", "did not confirm")
            if i == 0 and case == "quantity":
                text[7] = text[7].replace("75", "74")
            if i == 0 and case == "another_caption":
                text[0] = "Table 16: other locations"
            for j, value in enumerate(text):
                p.insert_text((54,121+24*j),value,fontsize=10)
            label = minimum+i+(3 if case=="wrong_leaf" and i==2 else 0)
            p.insert_text((301,757),str(label),fontsize=10)
        return doc.tobytes(garbage=3, deflate=True, no_new_id=True)


def stage(key, mode, test):
    old, new = (make(mode,test,r) for r in (False,True))
    with fitz.open(stream=old,filetype="pdf") as a, fitz.open(stream=new,filetype="pdf") as b:
        before, geometry = point(st.Index(a),0)
        after, _ = point(st.Index(b),0)
        allow = test == "ordinary"
        row = dict(source=0, before=before, literal=True, stratum=mode+"-"+test,
                   page=0 if allow else None, after=after if allow else [],
                   kind="printed" if allow else "veto")
        annotated = st.annotate(a, [(row,geometry)])
    folder = base/"pairs"/key
    files = [pin(folder/"old.pdf",annotated),pin(folder/"new.pdf",new)]
    lock = dict(n=1,input_sha256=files,gold=pin(folder/"truth.json",{"case-0001":row}),
                personal=False,group="check",split="hold",kind={row["kind"]:1})
    return dict(stratum=row["stratum"], expected="exact" if allow else "hold",
                lock=pin(folder/"lock.json",lock))


if __name__=="__main__":
    entries={}
    assert line in body and fixtures.base == base
    for i,(mode,probes) in enumerate(samples.items()):
        for j,test in enumerate(probes):
            name=f"pc{i}{j:02d}"
            entries[name]=stage(name,mode,test)
    print(len(entries),pin(base/"controls.json", entries))
