"""Artificial folio and publication markers, including look-alikes.
Run with PF_LAB pointing at an empty working directory. No network.
The publication codes are invalid by construction. All text is synthetic.
"""
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import acl_fetch
base = acl_fetch.base = Path(os.environ["PF_LAB"]).resolve()
from acl_fetch import pin
import acl_stage as st
from acl_stage import fitz, compact

assert fitz.VersionBind == "1.26.5"
groups = {
    "number": ["valid", "out_of_order", "in_body", "changed_start",
               "changed_end", "negation", "repeated", "new_section", "numeric_title"],
    "stamp": ["valid", "new_venue", "other_year", "not_a_stamp", "other_paper",
              "changed_title", "changed_opening", "negation", "repeated",
              "no_identifier", "no_abstract", "date_valid", "date_backwards", "date_impossible"],
}
line = "The archive preserves a labelled impression of the western shore."
body = [
    "A collection of prints arrived at the harbour museum in the spring of the following year.",
    "Several impressions are now kept together with sketches from the travelling exhibition.",
    "The librarians placed sheets along both sides of a table beside the central stair.",
    "Catalogues of old maps divide the coast into regions according to prevailing winds.",
    "An early survey shows traces of a dry channel upstream from the former lighthouse.",
    "Detailed observations of the material appear in the last volume of the series.",
    "One entry was recovered from the earliest copy of the illustrated guide.",
    "Independent reviewers confirmed the following observation from the original.",
    line,
    "A second observer annotated the index of historic postcards and the envelope.",
    "The label at the foot of the drawing gives the name of the print shop in the port.",
    "An older hand has listed further corrections near the edge of the exhibition map.",
    "When sufficient examples have been catalogued a curator will arrange a display.",
    "A photographer recorded the position of each item before putting it into storage.",
    "Measurements were taken on a cool and cloudy morning at the end of the season.",
    "Further notes on the conservation of large prints are available in the reference room.",
]

def page_text(mode, case, n, center, changed):
    text = body.copy()
    if n != center:
        text[8] = f"Companion leaf {n+1} records the history of an early collection of books."
    if not changed:
        return text
    if case == "repeated" and n == center + 1:
        text[8] = line
    if n != center:
        return text
    if case in ("changed_start", "changed_opening"):
        text[0] = text[0].replace("harbour", "village")
    if case == "changed_end":
        text[-1] = text[-1].replace("large", "small")
    if case == "negation":
        text[7] = text[7].replace("confirmed", "disproved")
    if case == "new_section":
        text[3] = "Excluded archive entries"
    return text

def make(mode, case, changed):
    numerals = mode == "number"
    center = (3 + int(changed)) if numerals else 0
    with fitz.open() as doc:
        for n in range(8 + int(numerals and changed)):
            p = doc.new_page(width=612, height=792)
            dep = case if changed else ""
            if numerals:
                value = n+1 if not (dep == "out_of_order" and n == center+2) else 99
                y = 110 if case == "in_body" else 50 if case == "numeric_title" else 755
                p.insert_text((302,y), str(value), fontsize=11)
                start = 152 if case == "in_body" else 73
            elif n == 0:
                heading = ("Published" if changed else "Under review")+" as a conference paper at "
                heading += ("OTHER" if dep == "new_venue" else "DEMO")+(" 2026" if dep == "other_year" else " 2025")
                if case.startswith("date_"):
                    heading = "Preprint "+({"date_valid":"5 April 2025", "date_impossible":"31 February 2025",
                                           "date_backwards":"3 January 2024"}[case] if changed else "1 March 2025")
                title = "A comparison of illustrated maritime collections"
                if dep == "changed_title":
                    title = title.replace("maritime", "botanical")
                for j, name in enumerate([heading, title, "from the coastal museum archives",
                                          "A fictional exhibit", "Summary" if dep == "no_abstract" else "Abstract"]):
                    p.insert_text((64,54+23*j),name,fontsize=11)
                start = 176
            else:
                start = 70
            for j, t in enumerate(page_text(mode,case,n,center,changed)):
                p.insert_text((64,start+24*j), t, fontsize=10)
            if not numerals and n == 0 and case != "no_identifier":
                key = "0000.00001" if dep == "other_paper" else "0000.00000"
                stamp = "arXiv:"+key+("v2" if changed else "v1")+" [cs.CL] 1 Jan 2025"
                p.insert_text((28,680),stamp,fontsize=13,rotate=0 if case == "not_a_stamp" else 90)
        return doc.tobytes(garbage=3,deflate=True,no_new_id=True),center

def point(idx, pos):
    t = idx.pages[0][pos]
    term = compact(line)
    assert t.count(term)==1
    begin = t.index(term)
    item = idx.point(pos,begin,begin+len(term))
    assert item
    return item

def stage(key, mode, case):
    old, source = make(mode,case,False)
    new, dest = make(mode,case,True)
    with fitz.open(stream=old,filetype="pdf") as a, fitz.open(stream=new,filetype="pdf") as b:
        before, geom = point(st.Index(a),source)
        after, _ = point(st.Index(b),dest)
        accept = case in ("valid","date_valid")
        item = dict(page=dest if accept else None, after=after if accept else [],
                    source=source,before=before,literal=True,stratum=mode+"-"+case,
                    kind="printed" if accept else "veto")
        annotated = st.annotate(a,[(item,geom)])
    root = base/"pairs"/key
    files = [pin(root/"old.pdf",annotated),pin(root/"new.pdf",new)]
    lock = dict(n=1,input_sha256=files,gold=pin(root/"truth.json",{"case-0001":item}),
                personal=False,group="check",split="hold",kind={item["kind"]:1})
    return dict(test=item["stratum"],expect="support" if accept else "no new promotion",
                lock=pin(root/"lock.json",lock))

if __name__=="__main__":
    index = {}
    for i,(kind,cases) in enumerate(groups.items()):
        for j,case in enumerate(cases):
            k = f"fc{i}{j:02d}"
            index[k] = stage(k,kind,case)
    print(len(index),"controls",pin(base/"controls.json",index))
