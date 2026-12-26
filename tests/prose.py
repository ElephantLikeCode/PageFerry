"""Paired revisions with unique quotes, selected without either matcher.

Usage: python tests/prose.py sample DIRECTORY
       node tests/editions.mjs --prose
       python tests/prose.py check [directory_of_reference_outputs]
DIRECTORY contains local Python 3.12 and 3.13 manual pairs named
howto-argparse12.pdf, howto-argparse13.pdf etc. See the comparison note.
"""
import fitz, sys, random, os, re, json, shutil, hashlib
from pathlib import Path
from collections import Counter
from statistics import median
from shuffle import lines,under
from compare_outputs import read_pdf

base=Path("qa")/os.getenv("PF_PROSE","prose")
names=["howto-"+s for s in ("argparse","curses","gdb_helpers","ipaddress","sockets","sorting","urllib2")]+["installing"]

def page_chars(page):
    records=[]
    tokens=[]
    n=-1
    for block in page.get_text("rawdict",flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        for line in block.get("lines",[]):
            n+=1
            j=0
            start=None
            for s in line['spans']:
                for ch in s['chars']:
                    c=ch["c"]
                    if c.isspace():
                        if start is not None:tokens.append((start,len(records)))
                        start=None
                        continue
                    if start is None:start=len(records)
                    records.append((c,[n,j],fitz.Rect(ch["bbox"])))
                    j+=1
            if start is not None:tokens.append((start,len(records)))
    assert all(len(c[0])==1 for c in records)
    return records,tokens

def stream(book):
    pages=[page_chars(p) for p in book]
    assert not any(list(p.annots()) for p in book)
    txt=["".join(t[0] for t in lines) for lines,_ in pages]
    return pages,txt,"\0".join(txt)

def draw_boxes(selection):
    out={}
    for _,(line,j),bounds in selection:
        if line in out:out[line]|=bounds
        else:out[line]=fitz.Rect(bounds)
    return list(out.values())

def build(root,name):
    rng=random.Random("pf-v2-prose-1-"+name)
    old=root/(name+"12.pdf")
    new=root/(name+"13.pdf")
    out=base/name
    out.mkdir(parents=True,exist_ok=True)
    truth={}
    with fitz.open(old) as a,fitz.open(new) as b:
        sources,_,before=stream(a)
        targets,texts,after=stream(b)
        pool={"line":[],"wrap":[]}
        for i,(chars,tokens) in enumerate(sources):
            for k in range(len(tokens)):
                size=rng.choice([3,5,8,12,16])
                if k+size>len(tokens):continue
                l,r=tokens[k][0],tokens[k+size-1][1]
                selection=chars[l:r]
                # Exclude headers, footers and non-paragraph transitions.
                if len(selection)<12 or len(selection)>133:continue
                if selection[0][2].y0<68 or selection[-1][2].y1>a[i].rect.height-64:continue
                dif=selection[-1][1][0]-selection[0][1][0]
                if dif not in [0,1]:continue
                if dif and not 6<=selection[-1][2].y0-selection[0][2].y0<=20:continue
                key="wrap" if dif else "line"
                pool[key].append((i,l,r,size))
        used=set()
        for key,limit in [("line",20),("wrap",12)]:
            rng.shuffle(pool[key]);count=0
            for i,l,r,size in pool[key]:
                if count>=limit:break
                if any((i,x) in used for x in range(l,r)):continue
                selection=sources[i][0][l:r]
                string="".join(c[0] for c in selection)
                if before.count(string)!=1 or after.count(string)!=1:continue
                if len(re.findall("[a-zA-Z]",string))<10:continue
                # Unique exact non-space occurrence across BOTH documents.
                # No check of identical neighbours or the old/new page gap.
                page=next(j for j,x in enumerate(texts) if string in x)
                left=texts[page].index(string)
                boxes=draw_boxes(selection)
                if any(bb.is_empty or bb.is_infinite for bb in boxes):continue
                src=[x[1] for x in selection]
                target=[x[1] for x in targets[page][0][left:left+len(string)]]
                p=a[i]
                if under(lines(p),boxes)!=src:continue
                tag=f"case-{len(truth)+1:04d}"
                annotation=p.add_highlight_annot([bb.quad for bb in boxes])
                annotation.set_info(title="Reader",content=tag)
                annotation.update()
                used.update((i,x) for x in range(l,r))
                truth[tag]={"source":i,"before":src,"page":page,"after":target,"words":size,"class":key}
                count+=1
        a.save(out/"old.pdf",garbage=4,deflate=True,no_new_id=True)
    shutil.copyfile(new,out/"new.pdf")
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    info={"source":[digest(old),digest(new)],"inputs":[digest(out/s) for s in ["old.pdf","new.pdf"]]}
    (out/"inputs.json").write_text(json.dumps(info,indent=2),encoding="utf8")
    (out/"truth.json").write_text(json.dumps(truth),encoding="utf8")
    print(name,len(truth),Counter(t["class"] for t in truth.values()),flush=True)

def score(ref):
    results={}
    allrows=[]
    for name in names:
        out=base/name
        truth=json.loads((out/"truth.json").read_text(encoding="utf8"))
        decisions=json.loads((out/"decisions.json").read_text(encoding="utf8"))
        assert set(decisions)==set(truth)
        orig=read_pdf(out/"old.pdf",truth)
        for tag,t in truth.items():assert orig[tag]==(t["source"],t["before"])
        tools={"batch":read_pdf(out/"batch.pdf",truth),"first":read_pdf(out/"first.pdf",truth)}
        if ref:tools["reference"]=read_pdf(ref/(name+".pdf"),truth)
        assert set(tools["batch"])=={k for k,v in decisions.items() if v["written"]}
        assert set(tools["first"])=={k for k,v in decisions.items() if v["located"]}
        def kind(dest,p):
            if not p:return "held"
            if p[0]!=dest["page"]:return "wrong_page"
            if p[1]==dest["after"]:return "exact"
            a=set(map(tuple,p[1]));b=set(map(tuple,dest["after"]))
            if not a&b:return "different"
            if a>b:return "extra"
            if a<b:return "partial"
            return "other_range"
        for k,t in truth.items():
            row=dict(group=name,tag=k,span=t["class"],distance=abs(t["source"]-t["page"]))
            for key,data in tools.items():
                row[key]=kind(t,data.get(k))
                if row[key]=="extra":
                    row[key+"_more"]=len(data[k][1])-len(t["after"])
            allrows.append(row)
    for split in ["all","line","wrap"]+names:
        rows=[r for r in allrows if split=="all" or split in (r["span"],r["group"])]
        info={"n":len(rows),"far":sum(i["distance"]>5 for i in rows)}
        for key in tools:
            info[key]=dict(Counter(r[key] for r in rows))
            sizes=[r[key+"_more"] for r in rows if r[key]=="extra"]
            if sizes:
                info[key+"_spill"]={"one_two":sum(q<=2 for q in sizes),"three_nine":sum(3<=q<=9 for q in sizes),
                    "ten_plus":sum(q>=10 for q in sizes),"median":median(sizes),"max":max(sizes)}
        results[split]=info
        if split in ("all","line","wrap"):print(split,info)
    (base/"scores.json").write_text(json.dumps(results,indent=2),encoding="utf8")
    (base/"per-case.json").write_text(json.dumps(allrows,indent=2),encoding="utf8")
if __name__=="__main__":
    if sys.argv[1]=="sample":
        for name in names:build(Path(sys.argv[2]),name)
    else:score(Path(sys.argv[2]) if len(sys.argv)>2 else None)
