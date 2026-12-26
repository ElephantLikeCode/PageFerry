"""Independent verification of generated markup. Requires pypdf and PyMuPDF."""
from pathlib import Path
from pypdf import PdfReader
import json,fitz,math
ROOT=Path("qa/study")
cases=json.loads((ROOT/"labels.json").read_text(encoding="utf8"))
source=PdfReader(ROOT/"new.pdf")
after=PdfReader(ROOT/"rewritten.pdf")
assert len(source.pages)==len(after.pages)
seen={}
children={}
for i,(p,q) in enumerate(zip(source.pages,after.pages)):
    assert p.extract_text()==q.extract_text(),i
    assert list(p.cropbox)==list(q.cropbox) and p.rotation==q.rotation
    for annot in q.get("/Annots",[]):
        obj=annot.get_object()
        if "/IRT" in obj:
            children[obj.raw_get("/IRT").idnum]=obj
        else:
            assert str(obj['/Contents']) not in seen
            seen[str(obj['/Contents'])]=(i+1,annot.idnum,obj)
assert len(seen)==sum(x["ready"] for x in cases)
for case in cases:
    if not case["ready"]:
        assert case["body"] not in seen
        continue
    num,ident,annot=seen[case["body"]]
    assert num==case["page"]
    assert annot["/T"]=="读者 / Reader"
    assert annot["/Subj"]=="待确认"
    assert annot["/Subtype"]=="/"+case["kind"]
    assert abs(float(annot["/CA"])-.64)<.0001
    assert max(abs(x-y) for x,y in zip(annot["/C"],[.98,.73,.16]))<.004
    assert annot["/AP"]["/N"].get_data()
    if case.get("reply"):
        assert children[ident]["/Contents"]=="收到 🐋" and children[ident]["/T"]=="Lee"
    q=list(map(float,annot["/QuadPoints"]))
    expect=case["expected"]
    assert len(q)==len(expect)
    for i in range(0,len(q),8):
        # The writer uses actual font ascent/descent, the generator uses a fixed
        # design box. Compare baseline direction and center, not arbitrary padding.
        quad=q[i:i+8];gold=expect[i:i+8]
        for j in [0,2]:
            a=[(quad[j+k]+quad[j+k+4])*.5 for k in [0,1]]
            b=[(gold[j+k]+gold[j+k+4])*.5 for k in [0,1]]
            assert math.dist(a,b)<2.1,(case["body"],a,b)
doc=fitz.open(ROOT/"rewritten.pdf")
original=fitz.open(ROOT/"new.pdf")
modified=0
for before,now in zip(original,doc):
    x=before.get_pixmap(alpha=False)
    y=now.get_pixmap(alpha=False)
    assert (x.width,x.height)==(y.width,y.height)
    if x.samples!=y.samples:modified+=1
assert modified==len(seen),modified
print(f"{len(seen)} verified annotations, {len(children)} attached replies, {modified} rendered pages changed. All source text and rotations preserved.")


# The full sentence was displayed, but only the selected noun phrase may be
# written. Cross-check the exact coverage with a separate extraction engine.
ctx=Path("qa/context")
with fitz.open(ctx/"approved.pdf") as approved:
    expected={0:"return a defective device",4:"your membership card"}
    for i,p in enumerate(approved):
        marks=list(p.annots() or [])
        assert len(marks)==int(i in expected),(i,len(marks))
        if not marks:continue
        mark=marks[0]
        assert mark.info['content']==f"Does this still apply? {i+1}"
        assert len(mark.vertices)==4
        box=fitz.Quad(mark.vertices).rect
        picked=[]
        for w in p.get_text("words"):
            center=fitz.Point((w[0]+w[2])/2,(w[1]+w[3])/2)
            if center in box:picked.append(w[4])
        assert " ".join(picked)==expected[i], (i,picked)
print("Review provided surrounding evidence; actual PDF covers only 2 confirmed selections.")

# Extended self-contained workbook: independently find each expected phrase
# in the revision, locate the written quad and compare character sets.
workbook=json.loads(Path("examples/desk.json").read_text(encoding="utf8"))
def covered(page,quads):
    ids=set()
    bounds=[q.rect for q in quads]
    seq=0
    for block in page.get_text("rawdict")["blocks"]:
        for line in block.get("lines",[]):
            for span in line["spans"]:
                for c in span["chars"]:
                    seq+=1
                    if c["c"].isspace():continue
                    a,b,d,e=c["bbox"]
                    if any(fitz.Point((a+d)/2,(b+e)/2) in r for r in bounds):ids.add(seq)
    return ids
with fitz.open("examples/desk-old.pdf") as old,fitz.open("examples/desk-new.pdf") as new,fitz.open("qa/desk-approved.pdf") as target:
    assert len(old)==12 and len(new)==len(target)==24
    seen=set()
    for i,(topic,q,z) in enumerate(workbook):
        page=old[i]
        ref=next(page.annots())
        choices=[j for j,p in enumerate(new) if p.search_for(z)]
        assert len(choices)==1,(topic,choices)
        j=choices[0]
        assert j not in seen
        seen.add(j)
        p=target[j]
        marks=list(p.annots())
        assert len(marks)==1,(topic,len(marks))
        test=marks[0]
        assert ref.type==test.type
        for key in ["title","content","subject"]:assert ref.info[key]==test.info[key],key
        expected=covered(p,p.search_for(z,quads=True))
        pts=test.vertices
        actual=covered(p,[fitz.Quad(pts[n:n+4]) for n in range(0,len(pts),4)])
        assert expected and actual==expected,(topic,len(expected-actual),len(actual-expected))
    for j,p in enumerate(target):
        assert p.get_text()==new[j].get_text()
        if j not in seen:assert not list(p.annots())
print("12/12 workbook annotations cover the exact revised glyphs. No marks on decoy pages.")
