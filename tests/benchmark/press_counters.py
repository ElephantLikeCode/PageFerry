"""Counterexamples for end labels and split words. Local synthetic PDFs only.

These labels test an automatic *decision*, not semantic correctness for
all users. For changed context the conservative expected action is hold.
"""
from folio_controls import base, body, fitz, line, pin, point, st

probes = {
    "extent": ("ordinary", "end_label", "missing_page", "duplicate", "first_label",
               "month", "day", "volume", "changed_year", "new_title", "negative",
               "quantity", "copyright", "other_owner", "descending", "collision"),
    "word": ("ordinary", "different_quantity", "negative", "wrong_word", "not_in_book",
             "explicit_hyphen", "productive", "column", "missing_line", "duplicate",
             "name", "changed_case", "digit", "operator", "chapter", "space"),
}


def book(mode, test, revised):
    code = test if revised else ""
    series = mode == "extent"
    n = (12 if revised else 10) if series else 1
    if code == "missing_page":
        n -= 1
    with fitz.open() as doc:
        for i in range(n+int(code == "duplicate" and not series)):
            page = doc.new_page(width=612, height=792)
            lines = list(body)
            assert lines[8] == line
            if series:
                top = "Proceedings of the 2024 Symposium on the History of Printing"
                end = 411 if revised else 409
                top += f", pages 400-{end}"
                when = "November 12-16, 2024 ©2024 Society for Historical Printing"
                title = "Stamps from the archives of a maritime museum"
                if revised:
                    when = when.replace("2024 ©", "2024. ©")+"."
                top = top.replace("History","Science") if code == "volume" else top
                if code == "month": when = when.replace("November","December")
                if code == "day": when = when.replace("12-16","11-16")
                if code == "changed_year": when = when.replace("2024","2025")
                if code == "new_title": title = title.replace("Stamps","Maps")
                if code == "copyright": when = when.replace("©2024","©2023")
                if code == "other_owner": when = when.replace("Society","Association")
                if code == "descending": top = top.replace("400-411","411-400")
                if code == "collision": top = top.replace("400-411","400-412")
                if i == 0:
                    for j,t in enumerate([top,when,title]):
                        page.insert_text((54,52+17*j),t,fontsize=9)
                if i and not (i == 1 and code == "duplicate"):
                    lines[8] = f"Record {i} describes another print and a separate collection."
                lines[7] = "The labels were sorted into lots of 18 plates before treatment."
                if code == "negative": lines[7] = lines[7].replace("were sorted","were not sorted")
                if code == "quantity": lines[7] = lines[7].replace("18","16")
                offset = int((code == "first_label" and i == 2) or
                             (code == "end_label" and i == n-1))
                page.insert_text((301,757),str(400+i+offset),fontsize=10)
            else:
                first,last = ("re","covering") if test == "productive" else ("conserv","ation")
                if test == "name": first = "Conserv"
                if test == "digit": first = "conserv2"
                word = first+last
                lines[0] = "Planning for "+word+" seldom takes less than a full month."
                if test == "not_in_book": lines[0] = body[0]
                if test == "missing_attestation":
                    lines[0] = body[0]
                    lines = [v.replace("conservation", "preservation") for v in lines]
                if code == "explicit_hyphen": lines[2] = f"Check the {first}-{last} record."
                lines[1] = "Local port inventory" if code != "chapter" else "Foreign port inventory"
                lines[7] = "The trustees agreed to send a report to the department."
                if code == "negative": lines[7] = lines[7].replace("agreed","did not agree")
                if code == "operator": lines[7] = lines[7].replace("agreed","agreed (-5)")
                if code == "space": lines[7] = lines[7].replace("a report","areport")
                rest = " requires agreement from 14 staff."
                if code == "different_quantity": rest = rest.replace("14","12")
                if code == "wrong_word": last += "s"
                if code == "changed_case": last = last.upper()
                if revised:
                    lines[9:10] = ["The new method of "+first+"-",last+rest]
                else:
                    lines[9] = "The new method of "+word+rest
            for j,t in enumerate(lines):
                x=54+(48 if code=="column" and j==10 else 0)
                y=115+j*15+(15 if code=="missing_line" and j>=10 else 0)
                page.insert_text((x,y),t,fontname="cour",fontsize=9)
        return doc.tobytes(garbage=3,deflate=True,no_new_id=True)


def build(key, mode, test):
    old, new = [book(mode,test,r) for r in (False,True)]
    with fitz.open(stream=old,filetype="pdf") as a,fitz.open(stream=new,filetype="pdf") as b:
        if test == "missing_attestation":
            assert a[0].get_text().count("conservation") == 1
            assert "conservation" not in b[0].get_text()
            assert "conserv-\nation" in b[0].get_text()
        before,geometry = point(st.Index(a),0)
        after,_ = point(st.Index(b),0)
        allow=test=="ordinary"
        item=dict(source=0,before=before,literal=True,stratum=mode+"-"+test,
                  page=0 if allow else None,after=after if allow else [],
                  kind="printed" if allow else "veto")
        data=st.annotate(a,[(item,geometry)])
    out=base/"pairs"/key
    hashes=[pin(out/"old.pdf",data),pin(out/"new.pdf",new)]
    lock=dict(n=1,input_sha256=hashes,gold=pin(out/"truth.json",{"case-0001":item}),
              personal=False,group="check",split="hold",kind={item["kind"]:1})
    return dict(stratum=item["stratum"],expected="exact" if allow else "hold",lock=pin(out/"lock.json",lock))


if __name__=="__main__":
    import sys
    # pd104 was incorrectly labelled. A footer still contained the word.
    # Do not overwrite that manifest. Generate the true negative in a new
    # directory, with readback assertions, under its own immutable key.
    if sys.argv[1:] == ["--supplement"]:
        case = build("pe001","word","missing_attestation")
        print(pin(base/"controls.json",{"pe001":case}))
        raise SystemExit
    assert not sys.argv[1:]
    cases={}
    for i,(mode,tests) in enumerate(probes.items()):
        for j,test in enumerate(tests):
            key=f"pd{i}{j:02d}"
            cases[key]=build(key,mode,test)
    print(len(cases),pin(base/"controls.json",cases))
