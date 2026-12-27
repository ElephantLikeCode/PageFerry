"""Optional offline review experiment for local Gamma 0.5.7.
Run the fixture builders first. Use only hash-pinned fictional data or the
explicitly selected public excerpts. One anonymous session, loopback only.

- Initial export without interventions.
- Apply every rough/closest suggestion without reading the reference.
- Correct flagged outcomes using the answer key to simulate ideal review.
- Inspect the rest with the same key; check the newly exported PDFs.
No elapsed human time or reader error rate can be inferred.
"""
import json, argparse
from pathlib import Path
from collections import Counter,defaultdict
import fitz
from gamma_local import LocalGamma,sha
from compare_outputs import read_pdf
from shuffle import lines,under
base=Path.cwd()

def read(f):return json.loads(f.read_text(encoding="utf8"))
def save(f,obj):f.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding="utf8")
def blocks(m):
    if m.get("properties",{}).get("pdf_position"):yield m
    for sub in m.get("children",[]):yield from blocks(sub)
def role(pos):
    if pos.get("lost"):return "closest" if pos.get("closest") else "lost"
    return "rough" if pos.get("approx") else "plain"
class Client(LocalGamma):
    def api(self,path,method="GET",obj=None,pdf=None):
        data=super().api(path,method,obj,pdf)
        if path=="/pages" and method=="POST":self.pid=data["id"]
        return data
    def tree(self):
        return list(blocks(self.api("/blocks/"+self.pid+"/subtree")["block"]))
    def change(self,m,position,quote=None):
        props={"pdf_position":position}
        if quote is not None:props["quote"]=quote
        reply=self.api("/blocks/"+m["id"],"PUT",{"properties":props})
        if not reply.get("ok"):raise ValueError("Block did not update")
    def export(self,f):
        buf=self.api("/pages/"+self.pid+"/export-pdf")
        assert buf.startswith(b"%PDF")
        f.write_bytes(buf)
def pos(view,rects):
    assert not view.rotation
    out=[dict(x1=a,y1=b,x2=c,y2=d) for a,b,c,d in rects]
    union=fitz.Rect()
    for r in rects:union |= fitz.Rect(r)
    return dict(pageNumber=view.number+1,width=view.rect.width,height=view.rect.height,
        boundingRect=dict(x1=union.x0,x2=union.x1,y2=union.y1,y1=union.y0),rects=out)
def solve(primary,newf,key,root,client):
    import gamma_local
    gamma_local.dest=root
    client.replace("raw",primary,newf)
    rows=client.tree()
    # Consume every suggestion on its own. No reference positions at this point.
    initial={}
    for i,b in enumerate(rows):
        props=b["properties"];p=props["pdf_position"]
        mode=role(p)
        initial[b["id"]]=mode
        if mode=="plain" or mode=="lost":continue
        loc=p if mode=="rough" else p["closest"]
        q=loc.get("quote",props.get("quote",""))
        clean={k:loc[k] for k in ("rects","boundingRect","pageNumber","width","height")}
        client.change(b,clean,q)
    later=client.tree()
    assert len(later)==len(rows)
    assert all(role(b["properties"]["pdf_position"])==("lost" if initial[b["id"]]=="lost" else "plain") for b in later)
    client.export(root/"suggested.pdf")
    print(key,"Gamma modes",dict(Counter(initial.values())),flush=True)
    return client,later,initial
def coords_for(page,pts):
    ls=lines(page);ranges=defaultdict(list)
    for line,ind in pts:ranges[line].append(ls[line][1][ind])
    rects=[]
    for values in ranges.values():
        u=fitz.Rect()
        for text,rect in values:u|=fitz.Rect(rect)
        rects.append(list(u))
    text=' '.join(''.join(x[0] for x in items) for items in ranges.values())
    return rects,text

def inputs(key):
    folders={"desk":base/"examples","sections":base/"qa/departments",
             "changed":base/"qa/editions/changed","removed":base/"qa/editions/removed"}
    origin=folders.get(key,base/"qa/carry"/key)
    tag="desk-" if key=="desk" else ""
    paths=[origin/(tag+s+".pdf") for s in ["old","new"]]
    prior=read(base/"docs/review03.json")["original_files"]
    expected=prior.get(key) if key in folders else read(base/"docs/review04.json")["inputs"][key]
    if [sha(p) for p in paths]!=expected:
        raise ValueError("Unexpected input bytes for "+key)
    return paths

def run(key,client,dest):
    old,new=inputs(key)
    root=dest/key
    root.mkdir(parents=True,exist_ok=True)
    client,rows,initial=solve(old,new,key,root,client)
    # Only now read the target ranges. Do not use benchmark answers to
    # pick the nearest candidate or auto-accept anything in the first pass.
    doc=fitz.open(new)
    if key=="desk":
        lineset=read(base/"examples/desk.json")
        truth={}
        for i,(topic,s,t) in enumerate(lineset):
            hits=[(pg.number+1,pg.search_for(t)) for pg in doc if pg.search_for(t)]
            assert len(hits)==1
            p,rect=hits[0]
            truth[str(i)]=dict(page=p,rect=[list(r) for r in rect],revision=t,group='desk',policy="changed")
        def markkey(b):
            q=b["properties"]["quote"]
            return str(next(i for i,(_,s,t) in enumerate(lineset) if ''.join(q.split()) in [''.join(z.split()) for z in (s,t)]))
        lookup={markkey(b):b for b in rows}
        def score(pdf):
            d={}
            with fitz.open(pdf) as p:
                for pg in p:
                    for a in pg.annots():
                        if not a.vertices:continue
                        q=a.vertices
                        picked=under(lines(pg),[fitz.Quad(q[j:j+4]).rect for j in range(0,len(q),4)])
                        hits=[(i,ok) for i,(_,s,t) in enumerate(lineset) for z,ok in [(s,'other_owner'),(t,'exact')] if picked and picked==under(lines(pg),pg.search_for(z))]
                        assert len(hits)==1
                        i,ok=hits[0];assert str(i) not in d;d[str(i)]=ok
            return {k:d.get(k,'none') for k in truth}
    else:
        folder=old.parent
        book=read(folder/"truth.json");truth={}
        for k,t in book.items():
            n=t["page"]
            rect,text=([],None) # defer geometry until a reviewer actually needs it
            v=t.get("group",t.get("class",key))
            truth[k]=dict(page=None if n is None else n+1,rect=rect,group=v,revision=text,
                policy="ambiguous" if v=="twin" else "deleted" if n is None else "changed" if v in ("rewrite","changed","revision","negation","duration") else "auto")
        lookup={b["content"].strip():b for b in rows}
        def score(pdf):
            saved=read_pdf(pdf,book);d={}
            for k,t in book.items():
                if k not in saved:d[k]="none";continue
                p,pts=saved[k]
                d[k]="spurious" if t["page"] is None else "wrong_page" if p!=t["page"] else "exact" if pts==t["after"] else "other_range"
            return d
    assert set(lookup)==set(truth) and len(rows)==len(truth)
    metrics={k:dict(group=t.get("group",key),policy=t["policy"],flag=initial[lookup[k]["id"]]) for k,t in truth.items()}
    def snapshot(name):
        pdf=root/(name+".pdf")
        result=score(pdf)
        with fitz.open(pdf) as check:assert len(check)==len(doc) and all(p.get_text()==b.get_text() for p,b in zip(check,doc))
        for k,r in result.items():
            metrics[k][name]=r
        print(key,name,dict(Counter(result.values())),flush=True)
    snapshot("raw");snapshot("suggested")
    for mode in ["flagged","all"]:
        for k,m in metrics.items():
            prev=m["suggested"] if mode=="flagged" else m["flagged"]
            if mode=="flagged" and m["flag"]=="plain":continue
            if mode=="all" and m["flag"]!="plain":continue
            t=truth[k];b=lookup[k]
            if t["page"] is None or t["policy"] in ("deleted","ambiguous"):
                if prev!="none":client.change(b,None);m["operation"]="discard"
            elif prev!="exact" or m["flag"]=="lost":
                p=doc[t["page"]-1]
                if not t["rect"]:
                    t["rect"],t["revision"]=coords_for(p,book[k]["after"])
                quote=t.get("revision") or t.get("text") or " ".join(p.get_textbox(fitz.Rect(r)) for r in t['rect'])
                client.change(b,pos(p,t['rect']),quote)
                m["operation"]="move"
            elif m["flag"] in ("rough","closest"):m["operation"]="accept"
            else:m["operation"]="unchanged"
        client.export(root/(mode+".pdf"))
        snapshot(mode)
    for k,m in metrics.items():
        desired="none" if truth[k]["policy"] in ("deleted","ambiguous") or truth[k]["page"] is None else "exact"
        if m["all"]!=desired:print("still different",k,m,flush=True)
        m["expected"]=desired
    save(root/"results.json",metrics)
    doc.close()

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("samples",nargs="+",choices=["desk","sections","changed","removed","inbox","library","fresh","middle"])
    samples=cli.parse_args().samples
    for item in samples:inputs(item)
    dest=base/"qa/gamma-review"
    dest.mkdir(exist_ok=True,parents=True)
    client=Client()
    for item in samples:run(item,client,dest)
if __name__=="__main__":main()
