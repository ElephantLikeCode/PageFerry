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
