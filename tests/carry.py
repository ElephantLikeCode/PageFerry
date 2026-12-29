"""Independent placement keys for the large-inbox and negative-control tests.
Generate labels first. The app sees only two PDFs. No test reads a candidate
string to decide what the right answer should be. Run from the project root.
"""
from pathlib import Path
from collections import Counter, defaultdict
from hashlib import sha256
from zipfile import ZipFile
import argparse, json, os, random, re
import fitz
from shuffle import lines, under
from compare_outputs import read_pdf

root=Path("qa")/"carry"
def write(f,v):
    f.write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
def read(f):
    return json.loads(f.read_text(encoding="utf8"))
def digest(f):
    return sha256(f.read_bytes()).hexdigest()
def page(book,rows,cn=False):
    pg=book.new_page(width=610,height=830)
    for j,txt in enumerate(rows):
        y=42+j*19.5
        assert y<810
        if not txt:continue
        ok=pg.insert_textbox(fitz.Rect(32,y-12,580,y+10),txt,fontsize=10.5,fontname="china-s" if cn else "helv")
        assert ok>=0,(j,txt)
    return pg.number

def mark(book,pno,rect,key):
    pg=book[pno]
    a=pg.add_highlight_annot(rect)
    a.set_info(title="Reader",content=key)
    a.update()
def positions(book,pno,quote):
    pg=book[pno]
    rect=pg.search_for(quote)
    assert len(rect)==1,(quote,pno,rect)
    pts=under(lines(pg),rect)
    assert pts
    return rect[0],pts
def finish(group,before,after,key):
    d=root/group
    d.mkdir(parents=True,exist_ok=True)
    for book,name in [(before,"old"),(after,"new")]:
        book.save(d/(name+".pdf"),garbage=4,deflate=True,no_new_id=True)
        book.close()
    write(d/"truth.json",key)
    write(d/"inputs.json",[digest(d/(t+".pdf")) for t in ("old","new")])
    print(group,len(key),dict(Counter(q["class"] for q in key.values())),flush=True)

# Every station has the same eight tasks. Page order is shuffled, not the
# ink. Fields, including very short abbreviations, can recur on every page.
fields=[
    ("Intake", "Confirm the ID of the assigned reader before starting the first observation.", "ID"),
    ("Storage", "Keep the sensor log in the desk drawer until the shift ends.", "sensor log"),
    ("Labels", "Record the pH on the label after rinsing the probe with clean water.", "pH"),
    ("Review", "The duty editor must check each sample report before signing the register.", "sample report"),
    ("Packing", "Place the UV filter on the lens and put the cap in the left pocket.", "UV"),
    ("Archive", "Retain the signed checklist for 30 days in a separate folder.", "signed checklist"),
    ("Handover", "Scan the QR code near the entrance when a new shift takes over.", "QR"),
    ("Return", "Send the final copy to the coordinator by Monday afternoon.", "final copy")
]
def inbox():
    kinds=["intact"]*15+["folio"]*12+["wrap"]*9+["partial"]*5+["twin"]*2+["removed"]*2
    def content(i,new):
        kind=kinds[i]
        group=f"Station {i+100} / instrument handover"
        data=[group,"Check the printed station number before opening the sample case."]
        for j,(title,phrase,quote) in enumerate(fields):
            data.append(f"{j+1}. {title}")
            if new and kind=="partial" and j==3:
                phrase=phrase.replace("must check","must not check")
            elif new and kind=="partial" and j==5:
                phrase=phrase.replace("30 days","90 days")
            if new and kind=="wrap":
                before,rest=phrase.split(quote)
                data.extend([before,quote+rest])
            else:data.append(phrase)
            data.append(f"Record {i+100}-{j+1} belongs to the shift supervisor.")
        data+=["Return the keys to the front desk and collect your personal belongings.",
               "Continue the daily record in the next issue of the register.",
               str(10+i+(94 if new and kind=="folio" else 0))]
        return data
    a,b=fitz.open(),fitz.open()
    key={};lookup=defaultdict(list)
    ids=[]
    for i,kind in enumerate(kinds):
        page(a,content(i,False))
        if kind!="removed":ids.append(i)
        if kind=="twin":ids.append(i)
    random.Random(41603).shuffle(ids)
    page(b,["Field station log", "Updated issue. Use the latest station number."])
    for i in ids:lookup[i].append(page(b,content(i,True)))
    for i,kind in enumerate(kinds):
        for j,(_,_,quote) in enumerate(fields):
            label=f"case-{len(key)+1:04d}"
            r,src=positions(a,i,quote)
            mark(a,i,r,label)
            new=lookup[i][0] if len(lookup[i])==1 else None
            target=positions(b,new,quote)[1] if new is not None else []
            category="negation" if kind=="partial" and j==3 else "duration" if kind=="partial" and j==5 else kind
            key[label]=dict(source=i,before=src,page=new,after=target,**{"class":category},
                policy="auto" if new is not None and category not in ("duration","negation") else "review")
    assert len(key)==360
    finish("inbox",a,b,key)

def guard():
    a,b=fitz.open(),fitz.open()
    key={}
    # Each pair has its own long, unchanged background and one risky change.
    # None is eligible for a transfer without a reviewer.
    changes=[
      ("person","Regular staff only","Visiting staff only","The transport expense must be submitted each month.","","transport expense"),
      ("amount","Refund detail","", "Pay the invoice only when the amount is above 1000 dollars.","Pay the invoice only when the amount is above 1100 dollars.","invoice"),
      ("unit","Renewal","", "Keep the access log for 24 hours.", "Keep the access log for 24 days.","access log"),
      ("case","Code", "", "Sign into the portal with account ProjectOne today.", "Sign into the portal with account Projectone today.","ProjectOne"),
      ("phrase","Handbook","", "The weekly briefing is held at the entrance.", "The monthly briefing is held at the entrance.","weekly briefing"),
      ("polarity","Travel","", "Staff must attach the boarding pass to the form.", "Staff must not attach the boarding pass to the form.","attach the boarding pass"),
      ("qualifier","Policy","","The supervisor may approve the travel plan.", "The supervisor may not approve the travel plan.", "travel plan"),
      ("range","档案管理","", "在存档之前，需保留申请表原件三年。","在存档之前，需保留申请表原件五年。","申请表原件"),
      ("negative","新生须知","", "注册后允许提交住宿申请。","注册后不允许提交住宿申请。","住宿申请"),
      ("owner","本科在读学生","研究生新生","注册申请必须在学期开始后办理。","","注册申请"),
      ("duration","提交时间","","提交回执的期限为十五日。","提交回执的期限为五日。","提交回执"),
      ("different","归档要求","","审核人需要提交成绩证明原件。","审核人需要提交在职证明原件。","成绩证明原件"),
    ]
    for i in range(4):
        for typ,owner,other,txt,edit,quote in changes:
            index=len(a);code=chr(65+i)+str(index+10)
            cn=not owner.isascii()
            start=[f"事项{code}办理指南","请核实办理地点和相关手续，准备齐全后再提交资料。"] if cn else [
                  "Handbook / procedure "+code, "Read these monthly updates before submitting your documents."]
            end=["所需其他材料请向服务窗口咨询，符合条件的人员可直接前往办理。","首次办理请携带本人有效身份证件。","本次变更的详细信息以正式通知为准。"] if cn else [
                  "The local service desk will receive questions about this procedure.",
                  "The original file must be available for inspection at the front desk.",
                  "Check the notice board for details of the next registration window."]
            p=page(a,start+[owner,txt]+end,cn)
            page(b,start+[other or owner,edit or txt]+end,cn)
            label=f"case-{index+1:04d}"
            r,src=positions(a,p,quote)
            mark(a,p,r,label)
            key[label]={"class":typ,"policy":"review","source":p,"before":src,"page":p,"after":None}
    finish("guard",a,b,key)

def vertical():
    cases=[
        ("side", "Research report 8824v1 17 Nov 2024", "Research report 8824v2 30 Jan 2025", "auto"),
        ("scope", "Regional Department 4.6", "Regional Department 4.7", "review"),
        ("topic", "Protocol 8721 rev. 5 [East]", "Protocol 8721 rev. 6 [West]", "review"),
        ("number", "Protocol 8721 rev. 5", "Protocol 8722 rev. 6", "review"),
        ("main", "Protocol 8721 rev. 5", "Protocol 8721 rev. 6", "review"),
    ]
    a,b=fitz.open(),fitz.open()
    key={}
    for i,(kind,one,two,decision)in enumerate(cases):
        quote="sample log "+str(i+61)
        body=["Instructions for staff",
              "Consult your regional liaison prior to starting the assigned shift.",
              "Item "+str(i+11)+" is listed in the documents belonging to your workstation.",
              "The employee shall keep the "+quote+" for the entire review period.",
              "A separate copy was filed with the registrar on "+str(3+i)+" September.",
              "Use only the approved materials for mechanical assembly and testing."]
        for book,caption in ((a,one),(b,two)):
            pg=book.new_page(width=610,height=830)
            pg.insert_text((28 if kind!="main"else 310,548),caption,fontsize=10,rotate=90)
            for j,t in enumerate(body):pg.insert_text((80,74+j*19),t,fontsize=10.5)
        k=f"case-{i+1:04d}"
        rect,src=positions(a,i,quote)
        mark(a,i,rect,k)
        key[k]=dict(source=i,before=src,page=i,after=positions(b,i,quote)[1],policy=decision)
        key[k]["class"]=kind
    finish("header-orientation",a,b,key)

def siblings():
    # A genuine scope change, a change of edition, and a swap in which
    # the marked quote remains in the same position but changes its owner.
    # All three have identical bodies except for the status or owner.
    for kind in ["ordinal","regional","swap","rare"]:
        a,b,key=fitz.open(),fitz.open(),{}
        for i in range(8):
            location="desk "+str(7131+i)
            name="Laboratory field manual "+str(531+i)
            q="issue "+str(2736+i)
            def text(new):
                if kind=="ordinal":status="Fourth edition" if new else "Third edition"
                if kind=="regional":status="Northern edition" if new else "Western edition"
                if kind=="swap":status="Site assistants" if new else "Maintenance technicians"
                if kind=="rare":status=("Revised edition" if new else "First edition") if not i else "Safety training"
                rows=[name,status,"Evening procedures",
                    "The rules below apply to the staff assigned to the service area.",
                    "Before opening the service window check the outstanding orders at "+location+".",
                    "Before logging out keep a record of "+q+" in the blue file at reception.",
                    "The team leader will double check the forms using code "+str(79055+i)+".",
                    "Place the report at the back of the manual on leaving the office."]
                if kind=='swap':
                    rows+=["Maintenance technicians" if new else "Site assistants",
                           "Different arrangements are in effect for field measurements at night."]
                return rows
            page(a,text(False));page(b,text(True))
            if kind=="rare" and i:continue
            namekey=f"case-{len(key)+1:04d}"
            box,src=positions(a,i,q);mark(a,i,box,namekey)
            key[namekey]=dict(source=i,page=i,before=src,after=positions(b,i,q)[1],
                            policy="auto" if kind=="ordinal" else "review",**{"class":kind})
        finish("header-"+kind,a,b,key)

def publishers():
    vertical()
    siblings()
    # The same two-letter field occurs in independent passages. Only two
    # document-level Release titles with a stable name may be discounted.
    for typ in ["edition","local","owners","single","inside","mixedcase"]:
        a,b=fitz.open(),fitz.open()
        key={}
        def rows(i,new):
            issue="4.7" if new else "4.6"
            name="Community clinic handbook, "
            head=name+"Release "+issue
            if typ=="owners":head=name+"Department "+issue
            if typ=="local" and new:head="Independent clinic handbook, Release "+issue
            if typ=="single" and i!=0:head="Community clinic handbook"
            location="local registry "+str(7810+i)
            code="XX" if new and typ=="inside" else "RX"
            # Each flank independently contains a globally unique field.
            return [head,"Annual checklist",
                "Staff on the morning shift must use the right binder for each district.",
                "Read through the pending cases and mark the records awaiting a response.",
                "Check the returned parcel and enter the number of the "+location+".",
                "Always verify the "+code+" sticker on the envelope before recording the result.",
                "Reference "+str(5581+i)+" is only valid with a "+("Code" if new and typ=="mixedcase" else "code")+" assigned to this team.",
                "Retain the printed sheet with the other work notes until the next review.",
                "Do not use these training forms outside your assigned district.",
                "The next scheduled meeting is recorded on the last page of this manual."]
        for i in range(8):
            page(a,rows(i,False))
            page(b,rows(i,True))
            if typ=="single" and i:continue
            k=f"case-{len(key)+1:04d}"
            r,src=positions(a,i,"RX");mark(a,i,r,k)
            pts=positions(b,i,"XX" if typ=="inside" else "RX")[1]
            key[k]={"class":typ,"policy":"auto" if typ=="edition" else "review",
                    "source":i,"before":src,"page":i,"after":pts}
        finish("header-"+typ,a,b,key)

def publications(zipfolder):
    # Python manuals not used in the earlier same-input study. A literal
    # cross-edition nonspace match must occur exactly once in each book.
    import prose
    names=["howto-annotations","howto-argparse-optparse","howto-instrumentation",
           "howto-isolating-extensions","howto-mro","howto-perf_profiling","whatsnew"]
    manuals=root/"sources";manuals.mkdir(parents=True,exist_ok=True)
    for version in ["12","13"]:
        with ZipFile(zipfolder/("py"+version+".zip")) as z:
            for name in names:
                file,=[f for f in z.namelist() if Path(f).name==name+".pdf"]
                (manuals/(name+version+".pdf")).write_bytes(z.read(file))
    prose.base=root
    for name in names:
        prose.build(manuals,name)
        dest=root/name/"truth.json"
        obj=read(dest)
        for v in obj.values():v["policy"]="location"
        write(dest,obj)

def dirs():
    return [d for d in sorted(root.iterdir()) if (d/"truth.json").is_file()]

def validate(mode):
    summary={}
    for d in dirs():
        truth=read(d/"truth.json")
        pairs=read(d/"inputs.json")
        assert [digest(d/(s+".pdf")) for s in ("old","new")]==(pairs if isinstance(pairs,list) else pairs["inputs"])
        marked=read_pdf(d/"old.pdf",truth)
        assert set(marked)==set(truth) and all(marked[k]==(q["source"],q["before"]) for k,q in truth.items())
        state=read(d/(mode+".json"))
        assert state["total"]==len(truth)
        output=d/(mode+".pdf")
        assert bool(state["written"])==output.is_file()
        if not state["written"]:saved={}
        else:
            saved=read_pdf(output,truth)
            with fitz.open(output) as saved_doc,fitz.open(d/"new.pdf") as new_doc:
                assert len(saved_doc)==len(new_doc) and all(p.get_text()==q.get_text() for p,q in zip(saved_doc,new_doc))
        assert len(saved)==state["written"]
        result=Counter()
        details=defaultdict(Counter)
        raw={}
        for k,t in truth.items():
            yes=t["policy"]!="review"
            if k not in saved:tag="held" if yes else "blocked"
            elif not yes:tag="unsafe"
            elif saved[k]!=(t["page"],t["after"]):tag="wrong"
            else:tag="correct"
            raw[k]=tag
            details[t["class"]][tag]+=1
            result[tag]+=1
        summary[d.name]=dict(result=result,by_class=details,pdf=digest(output) if saved else None,inputs=pairs)
        write(d/(mode+".labels.json"),raw)
        print(d.name,dict(result),dict(details) if d.name=="inbox" or result["unsafe"] else "",flush=True)
    write(root/(mode+"-score.json"),summary)
    if mode!="previous":
        assert all(not (v["result"].get("wrong") or v["result"].get("unsafe")) for v in summary.values())
        assert summary["inbox"]["result"]["correct"]>=300
        assert summary["guard"]["result"]["blocked"]==48
        assert summary["header-edition"]["result"]["correct"]==8
        assert summary["header-ordinal"]["result"]["correct"]==8
        for t,n in [("regional",8),("swap",8),("rare",1)]:
            assert summary["header-"+t]["result"]==Counter(blocked=n)
        assert summary["header-orientation"]["result"]==Counter(correct=1,blocked=4)

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--manuals",type=Path,help="Optional folder with py12.zip and py13.zip from the study")
    cli.add_argument("--headers",action="store_true")
    cli.add_argument("--check",choices=["previous","current"])
    args=cli.parse_args()
    if args.check:validate(args.check)
    elif args.headers:publishers()
    else:
        publishers()
        inbox()
        guard()
        if args.manuals:publications(args.manuals)
