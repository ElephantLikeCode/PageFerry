"""Controlled typography and unit cases for both language editions.

Only original text and PDF base fonts. Authored expectations are given to
the verifier, never to the browser. These are targeted tests, not estimates
of the frequency of revisions in real papers.
"""
from pathlib import Path
import json
import hashlib
import random
import re
import sys
import fitz

GROUPS = (
    "minutes seconds milliseconds microseconds nanoseconds millimetres "
    "centimetres kilometres metres kilograms milligrams millilitres",
    "minute second millisecond microsecond nanosecond millimeters "
    "centimeters kilometers meters kilogram milligram milliliters",
    "分钟 秒钟 毫秒 微秒 纳秒 毫米 厘米 千米 厘米 千克 毫克 毫升",
    "min ms mm km cm kg mL dB Hz kPa mmHg fps",
)
SITES = "inlet outlet bridge valley slope wharf meadow ferry field pier orchard island lake cabin brook beach ridge tower station marsh rock summit harbour jetty".split()
CITIES = list("湾港丘湖沙岭池台塘桥堤岛塔寺场道坡川田谷洞苑泉站")
negatives = ("other-value","stable","other-note","following","repeated","token-suffix")
BYLINE = ("C. Renée","陈晓 · Lab A","陈晓","何宁 / Zoë")


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def save(path, data):
    if not path.exists():
        with path.open("xb") as f:
            f.write(data)
    assert path.read_bytes()==data


def plan(series):
    # Each unit changes once. One counterexample per unit. Avoid multiple
    # correct answers by keeping the repeated old figure in the sentence.
    items=[]
    for k,unit in enumerate(GROUPS[series].split()):
        for pos in (True,False):
            i=len(items)
            zh=series>=2
            word=(CITIES[i]+"口监测站的样本读数") if zh else ("the "+SITES[i]+" reading")
            n=17+i
            amount=str(n)+" "+unit
            changed=str(n+5)+" "+unit
            control=negatives[k%len(negatives)] if not pos else "changed"
            def paragraph(fresh):
                value=changed if fresh and control!="stable" else amount
                if control=="following":
                    return ((word+"已登记。邻站为"+value+"。") if zh else
                            ("We logged "+word+". The next site reported "+value+"."))
                if control=="token-suffix":
                    value+="ometer"
                extra=(("，对照组为"+amount)if zh else " against "+amount+" at baseline")if control=="repeated" else ""
                return ((word+"为"+value+extra+"。") if zh else
                        ("We recorded "+word+" at "+value+extra+"."))
            memo=str(n-3)+" "+unit if control=="other-value" else "71 days" if control=="other-note" else amount
            # Deliberately mix interface and manuscript languages, combining
            # accents, an em dash, non-ASCII names and CJK punctuation.
            content=("附录 · "+SITES[i]+" — 引用 "+memo+"。" if series in (0,2) else
                     "Étude "+str(i+1)+" — read "+memo+" (复核)")
            items.append(dict(goal=pos, kind=control, word=word, old=paragraph(False),
                              new=paragraph(True),note=content,author=BYLINE[series],
                              amended=content.replace(amount,changed) if pos else content))
    random.Random(10401+series).shuffle(items)
    return items


def render(series, rows, fresh):
    with fitz.open() as doc:
        if fresh and series in (1,2):
            doc.new_page(width=612,height=768).insert_text((49,63),"New edition    /    Revision note")
        for i,r in enumerate(rows):
            if i%4==0:
                p=doc.new_page(width=612,height=768)
                p.insert_text((48,51),"BILINGUAL FIELD NOTES      /      "+str(i//4+1),fontsize=9,fontname="hebo")
                p.draw_line((48,64),(556,64),width=.6)
            y=127+(i%4)*150+(9 if fresh else 0)
            x=58 if fresh else 48
            p.insert_text((x,y-18),"Observation "+str(i+1),fontsize=9,color=(.08,.34,.34))
            line=r["new" if fresh else "old"]
            split=re.search(r"(?:[0-9]+ [分毫微纳厘千秒])(?=[钟秒米克升])",line)
            if series==2 and split and fresh and r["goal"]:
                line=line[:split.end()]+"\n"+line[split.end():]
            for n,row in enumerate(line.splitlines()):
                p.insert_text((x,y+n*20),row,fontsize=11.5,fontname="china-s" if series>=2 else "tiro")
            boxes=p.search_for(r["word"],quads=True)
            assert len(boxes)==1 and max(w[2] for w in p.get_text("words"))<595,(series,i)
            assert re.sub(r"\s+","",line) in re.sub(r"\s+","",p.get_text())
            r["to" if fresh else "from"]=p.number
            if not fresh:
                a=p.add_highlight_annot(boxes[0])
                a.set_info(title=r["author"],content=r["note"])
                a.update()
        return doc.tobytes(garbage=4,deflate=True,no_new_id=True)


def build(root):
    records={}
    for idx in range(len(GROUPS)):
        k=f"b{idx+1}"
        base=root/k
        base.mkdir(exist_ok=True,parents=True)
        rows=plan(idx)
        for fresh,name in [(False,"old.pdf"),(True,"new.pdf")]:
            save(base/name,render(idx,rows,fresh))
        save(base/"truth.json",(json.dumps(rows,ensure_ascii=False,sort_keys=True)+"\n").encode())
        records[k]={f:sha(base/f) for f in ("old.pdf","new.pdf","truth.json")}
    save(root/"manifest.json",(json.dumps(records,indent=2)+"\n").encode())
    print("Synthetic inputs",len(records),sha(root/"manifest.json"))


if __name__=="__main__":
    build(Path(sys.argv[1]))
