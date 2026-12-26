"""Reproducible, wholly synthetic transfer trials; no applications imported.
One authored mark per page. The field reviewer and the walk-in visitor are
distinct audiences. We always mark the passage addressed to field reviewers.
"""
from pathlib import Path
import sys, json, os, re
from collections import Counter
import fitz
from shuffle import lines, under
from compare_outputs import read_pdf

base=Path("qa")/os.getenv("PF_EDITIONS","editions")
groups=["polish","preface","wrap","repeated","changed","removed"]
places=["Beacon","Studio","Cove","Gardens","Port","Hill","Harbor","Grove","Meadow","Westbank","Canal","Orchard",
        "石塘","松林","杏园","茶山","东湖","北岸","竹林","西峰","鹭岛","星港","渔村","滨河"]

def write(page,x,y,t,zh,size=13):
    page.insert_text((x,y),t,fontname="china-s" if zh else "helv",fontsize=size)

def section(page,group,i,new):
    place=places[i]
    zh=i>=12
    lead=(place+"资料室的调阅流程适用于本月的驻地研究员。" if zh else
        "The "+place+" archive serves resident researchers in this section.")
    trail=("离开"+place+"资料室时，请将记录本交还值班人员。" if zh else
           "When leaving the "+place+" archive, hand your logbook to the duty officer.")
    pref=(place+"档案馆借阅细则" if zh else place+" archive handbook")
    title="研究员借阅" if zh else "Resident researchers"
    visiting="访客专区" if zh else "Day visitors"
    line=place+"原件须在七日内归还。" if zh else "Please return the "+place+" originals within seven days."
    revised=line.replace("七","九").replace("seven","nine")
    copy=new and group in ("repeated","changed","removed")
    text=revised if new and group=="changed" else line
    # Both outputs are specified by the author before a transfer is attempted.
    absent=new and group=="removed"
    write(page,40,48,pref,zh,20)
    write(page,40,76,("试行新稿" if new else "内部初稿") if zh else ("Revised edition" if new else "First edition"),zh,11)
    y=160+(i%3)*17 if new else 146
    x=51 if new else 40
    write(page,x,y,title,zh,16)
    write(page,x,y+34,lead,zh)
    if not absent:
        if group=="wrap" and new:
            split=6 if zh else text.index(" originals")
            for j,t in enumerate([text[:split],text[split:].lstrip()]):
                write(page,x,y+70+j*21,t,zh)
        else:write(page,x,y+70,text,zh)
    write(page,x,y+(58 if absent else 112)+(21 if group=="wrap" and new else 0),trail,zh)
    if copy:
        write(page,40,440,visiting,zh,17)
        write(page,40,470,("以下事项只适用于当天到馆的普通访客。" if zh else "Only the following terms apply to visitors on a day pass."),zh)
        write(page,40,506,line,zh)
        write(page,40,542,("访客手续请在大厅另一侧办理。" if zh else "Report to the visitor counter across the foyer."),zh)
    block=[(ln,c) for ln,(_,chars) in enumerate(lines(page)) for c,(_,bb) in enumerate(chars) if y+49<(bb[1]+bb[3])/2<y+92]
    if not new:
        quad=page.search_for(line,quads=True)
        assert len(quad)==1,(place,quad)
        mark=page.add_highlight_annot(quad)
        key=f"case-{i+1:04d}"
        mark.set_info(title="Reader",content=key)
        mark.update()
        assert under(lines(page),[quad[0].rect])==[list(v) for v in block]
    if absent:return []
    parts=lines(page)
    actual="".join(parts[k][1][n][0] for k,n in block)
    assert actual==re.sub(r"\s","",text),(group,place,actual,text)
    return block

def generate():
    base.mkdir(parents=True,exist_ok=True)
    for group in groups:
        dest=base/group
        dest.mkdir(exist_ok=True)
        a,b=fitz.open(),fitz.open()
        if group=="preface":
            for j in range(2):
                b.new_page(width=600,height=720).insert_text((48,75),"Archive bulletin / preliminary leaf "+str(j+1))
        truth={}
        for i in range(len(places)):
            ix=section(a.new_page(width=600,height=720),group,i,False)
            target=section(b.new_page(width=600,height=720),group,i,True)
            truth[f"case-{i+1:04d}"]={"source":i,"before":ix,"page":len(b)-1 if target else None,"after":target}
        for name,doc in [("old",a),("new",b)]:
            (dest/(name+".pdf")).write_bytes(doc.tobytes(garbage=4,deflate=True,no_new_id=True));doc.close()
        (dest/"truth.json").write_text(json.dumps(truth),encoding="utf8")
        print(group,len(truth))
def compare(folder,ref_dir=None):
    results={}
    for group in groups:
        dest=folder/group
        truth=json.loads((dest/"truth.json").read_text(encoding="utf8"))
        before=read_pdf(dest/"old.pdf",truth)
        assert set(before)==set(truth)
        for key,(page,picked) in before.items():
            assert page==truth[key]["source"] and picked==truth[key]["before"],key
        def score(out):
            counts=Counter()
            for key,t in truth.items():
                pred=out.get(key)
                if pred is None:counts["held" if t["page"] is not None else "absent_unwritten"]+=1
                elif t["page"] is None:counts["absent_written"]+=1
                elif pred[0]!=t["page"]:counts["wrong_page"]+=1
                elif pred[1]==t["after"]:counts["exact"]+=1
                elif set(map(tuple,pred[1]))>set(map(tuple,t["after"])):counts["extra"]+=1
                elif not set(map(tuple,pred[1]))&set(map(tuple,t["after"])):counts["disjoint"]+=1
                else:counts["other_range"]+=1
            return dict(counts)
        rows=json.loads((dest/"decisions.json").read_text(encoding="utf8"))
        assert set(rows)==set(truth)
        written={k for k,v in rows.items() if v["written"]}
        batch=read_pdf(dest/"batch.pdf",truth) if written else {}
        assert set(batch)==written
        top=read_pdf(dest/"first.pdf",truth) if any(v["located"] for v in rows.values()) else {}
        assert set(top)=={k for k,v in rows.items() if v["located"]}
        result={"n":len(truth),"batch":score(batch),"first_proposal":score(top)}
        if ref_dir is not None:result["reference"]=score(read_pdf(ref_dir/(group+".pdf"),truth))
        results[group]=result
        print(group,result)
    (folder/"scores.json").write_text(json.dumps(results,indent=2),encoding="utf8")
    return results
if __name__=="__main__":
    if sys.argv[1:2]==["check"]:
        ref=next((Path(x) for x in sys.argv[2:] if x!="--require-current"),None)
        summary=compare(base,ref)
        if "--require-current" in sys.argv:
            for group,row in summary.items():
                assert row["n"]==24
                if group=="removed":
                    assert row["batch"]==row["first_proposal"]=={"absent_unwritten":24}
                    continue
                assert row["first_proposal"]=={"exact":24},(group,row)
                assert set(row["batch"])<={"exact","held"},(group,row)
                minimum={"changed":0,"wrap":12}.get(group,24)
                assert row["batch"].get("exact",0)>=minimum,(group,row)
                if group=="changed":assert row["batch"]=={"held":24}
    else:generate()
