"""Select annotations without requiring any text to be unique.
A permutation, page rotation and deliberate duplication supply the oracle.
Only the local generated pair leaves the generator, never the lookup map.
Requires PyMuPDF. Use with public or original documents only.
"""
import json, random, sys, os, functools
from collections import Counter
from pathlib import Path
import fitz

base=Path("qa")/os.getenv("PF_STRESS","shuffle")
base.mkdir(parents=True,exist_ok=True)
def lines(page):
    spans=[]
    for b in page.get_text("rawdict",flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        for ln in b.get("lines",[]):
            chars=[(a['c'],a['bbox']) for s in ln['spans'] for a in s['chars'] if not a['c'].isspace()]
            spans.append((ln["dir"],chars))
    return spans
def under(text,rectangles):
    found=[]
    for i,(_,words) in enumerate(text):
        for j,(_,bb) in enumerate(words):
            x0,y0,x1,y1=bb
            v=fitz.Point((x0+x1)*.5,(y0+y1)*.5)
            if any(v in box for box in rectangles):found.append([i,j])
    return found
def sample(paths):
    rng=random.Random(int(os.getenv("PF_SEED","261226")))
    original=fitz.open()
    target=fitz.open()
    for path in paths:
        with fitz.open(path) as doc:
            selected=sorted(rng.sample(range(len(doc)),min(20,len(doc))))
            for k in selected:
                original.insert_pdf(doc,from_page=k,to_page=k,links=False,annots=False,widgets=False,final=k==selected[-1])
    mapping={}
    order=list(range(len(original)))
    order.extend(range(1,len(original),5))
    rng.shuffle(order)
    target.new_page(width=555,height=670).insert_text((35,50),"Preface: a new page with no marks.")
    for k,i in enumerate(order):
        target.insert_pdf(original,from_page=i,to_page=i,links=False,annots=False,widgets=False,final=k==len(order)-1)
        p=target[-1]
        p.set_rotation((k%4)*90)
        mapping.setdefault(i,[]).append(len(target)-1)
    target.save(base/'new.pdf',garbage=4,deflate=True)
    target.close()
    oracle={}
    for i,p in enumerate(original):
        text=lines(p)
        choices=[k for k,(direction,s) in enumerate(text) if len(s)>=8 and abs(direction[0]-1)<.01 and abs(direction[1])<.01]
        rng.shuffle(choices)
        for j,width in enumerate([2,5,12,24,38][:len(choices)]):
            line=choices[j]
            chars=text[line][1]
            left=rng.randrange(max(1,len(chars)-width+1))
            subset=chars[left:left+width]
            u=fitz.Rect(subset[0][1])
            for _,bounds in subset[1:]:u|=fitz.Rect(bounds)
            if u.width<1 or u.height<1:continue
            mid=under(text,[u])
            if not mid:continue
            key=f"case-{len(oracle)+1:04d}"
            annotation=p.add_highlight_annot(u)
            annotation.set_info(content=key,title="Reader")
            annotation.update()
            oracle[key]={"pages":mapping[i],"indices":mid,"width":width,"source":i}
    original.save(base/"old.pdf",garbage=4,deflate=True)
    original.close()
    (base/"truth.json").write_text(json.dumps(oracle),encoding="utf8")
    print(len(mapping),"original pages,",len(order)+1,"new pages,",len(oracle),"marks; duplicate controls",sum(len(r["pages"])>1 for r in oracle.values()))

def score():
    truth=json.loads((base/"truth.json").read_text(encoding="utf8"))
    rows=json.loads((base/"rows.json").read_text(encoding="utf8"))
    assert set(truth)=={row['id'] for row in rows}
    safe={r["id"] for r in rows if r["batch"]}
    saved={}
    details=[]
    with fitz.open(base/"written.pdf") as doc:
        for page in doc:
            marks=list(page.annots())
            if not marks:continue
            page_text=lines(page)
            for a in marks:
                key=a.info['content']
                assert key not in saved
                v=a.vertices
                got=under(page_text,[fitz.Quad(v[n:n+4]).rect for n in range(0,len(v),4)])
                saved[key]={"page":page.number,"indices":got}
    assert set(saved)==safe
    dest_doc=fitz.open(base/"new.pdf")
    @functools.lru_cache(maxsize=100)
    def target(idx):
        p=dest_doc[idx]
        return lines(p),p.derotation_matrix
    for r in rows:
        key=r["id"];dest=truth[key]
        pages=dest["pages"]
        copied=len(pages)>1
        ok=r['first'] in pages
        first_exact=False
        if ok:
            body,back=target(r['first'])
            actual=under(body,[fitz.Rect(box)*back for box in r["rect"]])
            first_exact=actual==dest["indices"]
        correct=key in saved and saved[key]["page"] in pages and saved[key]["indices"]==dest["indices"]
        if r["batch"] and (not correct or copied):print("Check",key,dest["source"],r["first"],r["reason"],copied,correct)
        details.append(dict(width=dest["width"],copied=copied,first_page=ok,first_exact=first_exact,batch=r["batch"],exact=correct,
                     unsafe=bool(r["batch"] and (not correct or copied)),reason=r["reason"]))
    dest_doc.close()
    def summary(subset):
        return dict(n=len(subset),**{field:sum(row[field] for row in subset) for field in ["first_page","first_exact","batch","exact","unsafe"]})
    report=dict(total=summary(details),unique_pages=summary([r for r in details if not r["copied"]]),
               duplicate_pages=summary([r for r in details if r["copied"]]),by_width={i:summary([r for r in details if r["width"]==i]) for i in [2,5,12,24,38]},
               reasons=Counter(row["reason"] for row in details))
    (base/"result.json").write_text(json.dumps(report,indent=2),encoding="utf8")
    print(report)
    assert report["total"]["unsafe"]==0
    assert report["total"]["exact"]>0
    if not os.getenv("PF_STRESS"):
        assert report["duplicate_pages"]["n"]>0 and report["duplicate_pages"]["batch"]==0
        assert report["total"]["first_exact"]==report["total"]["n"]
if __name__=="__main__":
    if sys.argv[1:2]==["check"]:score()
    else:sample(sys.argv[1:] or ["examples/desk-new.pdf","examples/after.pdf"])
