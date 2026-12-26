"""Small proof sheets: two authored highlights start mid-line and end on the next.
Generate: python tests/proofs.py
Render standard PDF appearance streams: python tests/proofs.py render [reference.pdf]
"""
import sys, json
from pathlib import Path
import fitz
from shuffle import lines,under
from compare_outputs import read_pdf

base=Path("qa/proof-sheets")
base.mkdir(exist_ok=True,parents=True)
stories=[
    ("修复室预约",["每逢周六，修复室对外开放。","请提前预约，","并携带纸质凭证。","下午四点后停止入场。"]),
    ("Reading room",["The archive opens at nine. ","Reserve a seat today","and bring your pass."," Check the desk for your key."])
]
def make(new):
    doc=fitz.open()
    result={}
    for i,(title,(a,b,c,d)) in enumerate(stories):
        p=doc.new_page(width=530,height=262)
        face="china-s" if not i else "helv"
        navy=(.07,.11,.21);blue=(.12,.25,.66)
        p.insert_text((30,34),"FIELD GUIDE    /    0"+str(i+1),fontname="hebo",fontsize=11,color=blue)
        p.insert_text((411,34),"REVISION  02" if new else "ORIGINAL  01",fontname="hebo",fontsize=11,color=blue)
        p.draw_line((30,47),(500,47),width=.6,color=navy)
        p.insert_text((30,83),title,fontname=face,fontsize=22,color=navy)
        y=142 if new else 127
        if new:p.insert_text((30,106),"周末开放须知" if not i else "Weekend opening hours",fontname=face,fontsize=11,color=blue)
        for n,line in enumerate([a+b,c+d]):
            p.insert_text((30,y+n*32),line,fontsize=18 if not i else 17,fontname=face,color=navy)
        p.draw_line((30,217),(500,217),width=.6,color=navy)
        p.insert_text((30,240),"PageFerry   /   Fictional example",fontname="helv",fontsize=10,color=blue)
        q=p.search_for(b,quads=True)+p.search_for(c,quads=True)
        assert len(q)==2
        tag=f"case-{i+1:04d}"
        body=lines(p)
        points=under(body,[it.rect for it in q])
        wanted="".join(body[k][1][j][0] for k,j in points)
        assert wanted=="".join((b+c).split()),(wanted,b,c)
        result[tag]={"page":i,"after":points,"text":wanted}
        if not new:
            mark=p.add_highlight_annot(q)
            mark.set_info(title="Reader",content=tag);mark.update()
    (base/("new.pdf" if new else "old.pdf")).write_bytes(doc.tobytes(deflate=True,garbage=4,no_new_id=True))
    doc.close()
    return result
if sys.argv[1:2]==["render"]:
    truth=json.loads((base/"truth.json").read_text(encoding="utf8"))
    sources=[("original",base/"old.pdf"),("pageferry",base/"pageferry.pdf")]
    if len(sys.argv)>2:sources.append(("reference",Path(sys.argv[2])))
    for nick,path in sources:
        entries=read_pdf(path,truth)
        print(nick,{k:len(v[1]) for k,v in entries.items()})
        if nick=="pageferry":
            for k,dest in truth.items():assert entries[k]==(dest["page"],dest["after"])
        with fitz.open(path) as doc:
            for p in doc:
                p.get_pixmap(matrix=fitz.Matrix(2,2),annots=True).save(base/(nick+"-"+str(p.number)+".png"))
else:
    make(False);(base/"truth.json").write_text(json.dumps(make(True),indent=2),encoding="utf8")
