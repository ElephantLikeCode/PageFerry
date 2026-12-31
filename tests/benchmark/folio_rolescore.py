"""Score downloaded, reopened PDFs at the intended role, then with PDFium.

The comparator and the app only see the two registered PDF files. A
different matching quotation is counted separately even if its spelling
is identical. Missing items are never counted as correct. No text leaves
the lab. Supply PF_LAB and execute one mode per run.
"""
from collections import Counter
import argparse
import ctypes

import fitz
import grade
import folio_pdfium as second
from folio_holdout import OUT, pin, sha
from folio_rolebuild import PLAN, PILOT, read
from folio_roleset import READING, ENGINE


def classify(hits, alternatives, role):
    if not hits:
        return "."
    if len(hits)!=1:
        return "+"
    where=[hits[0][0],hits[0][1]]
    for k, target in alternatives.items():
        if where==target:
            return "=" if role==k else "X"
    return "!"


def marked_rectangles(page):
    # Publisher PDFs retain their original link annotations. A link or
    # popup has no bearing on the match; fail on any other unexpected type.
    api=second.api
    for j in range(api.FPDFPage_GetAnnotCount(page)):
        obj=api.FPDFPage_GetAnnot(page,j)
        assert obj
        try:
            kind=api.FPDFAnnot_GetSubtype(obj)
            if kind in (api.FPDF_ANNOT_LINK,api.FPDF_ANNOT_POPUP):
                continue
            assert kind==api.FPDF_ANNOT_HIGHLIGHT
            n=api.FPDFAnnot_CountAttachmentPoints(obj)
            assert 1<=n<=64
            boxes=[]
            for index in range(n):
                q=api.FS_QUADPOINTSF()
                assert api.FPDFAnnot_GetAttachmentPoints(obj,index,ctypes.byref(q))
                corners=((q.x1,q.y1),(q.x2,q.y2),(q.x3,q.y3),(q.x4,q.y4))
                x,y=zip(*corners)
                boxes.append((min(x),min(y),max(x),max(y)))
            yield second.content_id(obj),boxes
        finally:
            api.FPDFPage_CloseAnnot(obj)


def independent(doc, pdf, truth, cache):
    """Compare covered PDFium character indices at all competing slots."""
    by_page={}
    reference={key:{} for key in truth}
    for key,row in truth.items():
        for who,(page,ids) in row["after"].items():
            by_page.setdefault(page,[]).append((key,who,ids))
    placed={}
    failures=0
    with second.pdfium.PdfDocument(pdf) as file:
        assert len(file)==len(doc)
        for i in range(len(file)):
            page=file[i]
            try:
                annotations=list(marked_rectangles(page))
                if not annotations and i not in by_page:
                    continue
                grid=second.Glyphs(page)
                if i in by_page:
                    target=doc[i]
                    if i not in cache:
                        cache[i]=grade.lines(target)
                    assert not target.rotation
                    mapping=~target.transformation_matrix
                    for key,who,ids in by_page[i]:
                        boxes=[list(box*mapping) for box in grade.boxes(cache[i],ids)]
                        space,text,_=grid.covered(boxes)
                        check=second.normalized(grade.at(cache[i],ids))
                        if not space or text!=check:
                            failures+=1
                        else:
                            reference[key][who]=[i,space]
                for key,boxes in annotations:
                    positions,_,_=grid.covered(boxes)
                    assert key in truth
                    placed.setdefault(key,[]).append((i,positions))
            finally:
                page.close()
    result=[]
    for key,v in sorted(truth.items()):
        code=classify(placed.get(key),reference[key],v["role"][0])
        if code=="!" and set(reference[key])!=set(v["after"]):
            code="?"
        result.append(code)
    return "".join(result),failures


def reopened(pdf,truth,doc,lookup):
    items,extras=grade.read_export(pdf,doc,lookup,truth)
    assert not extras,dict(extras)
    trace={}
    tally=[]
    comments=[]
    for key,row in sorted(truth.items()):
        found=items.get(key,[])
        actual=[site for site,unchanged,rough in found]
        trace[key]=found
        tally.append(classify(actual,row["after"],row["role"][0]))
        comments.append("." if not found else "=" if len(found)==1 and found[0][1] else "!")
    if not pdf.exists():
        assert not items
        observed,unknown="."*len(truth),0
    else:
        observed,unknown=independent(doc,pdf,truth,lookup)
    return dict(raw="".join(tally),pdfium=observed,uncertain=unknown,notes="".join(comments)),trace


def inspect(key,row,mode,folder):
    pair=OUT/"pairs"/key
    frozen=read(pair/"lock.json")
    assert sha((pair/"lock.json").read_bytes())==row["lock"]
    assert frozen["personal"] is False
    for filename in ("old.pdf","new.pdf","truth.json"):
        assert sha((pair/filename).read_bytes())==frozen["outputs"][filename]
    truth=read(pair/"truth.json")
    record=read(folder/"run.json")
    assert record["lock"]==row["lock"]
    if mode=="pf":
        assert record["reader"]==READING and record["engine"]==ENGINE
    else:
        assert record["mode"]=="gamma-local"
    for name,digest in record["outputs"].items():
        assert name in ("site.pdf","raw.pdf","suggested.pdf","flags.json")
        assert sha((folder/name).read_bytes())==digest
    for name in ("site.pdf","raw.pdf","suggested.pdf"):
        assert (folder/name).is_file()==(name in record["outputs"])
    classes=[v["role"] for k,v in sorted(truth.items())]
    assert len(classes)==row["n"]
    result=dict(classes=classes)
    with fitz.open(pair/"new.pdf") as doc:
        cache={}
        result["auto"],actual=reopened(folder/"raw.pdf",truth,doc,cache)
        result["all"],_=reopened(folder/"suggested.pdf",truth,doc,cache)
        if mode=="pf":
            web,reader=reopened(folder/"site.pdf",truth,doc,cache)
            assert web==result["auto"] and reader==actual
            assert record["result"]["kept"]==sum(bool(x) for x in reader.values())
            result["index"]=record["result"]["codes"]
            assert len(result["index"])==len(classes)
        else:
            flags=dict(read(folder/"flags.json"))
            assert set(flags)==set(truth)
            result["flags"]="".join({"plain":"P","rough":"A","lost":"L","closest":"C"}[flags[k]] for k in sorted(truth))
    return result


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("mode",choices=("pf","gamma"))
    cli.add_argument("--pilot",action="store_true")
    cli.add_argument("--available",action="store_true")
    cli.add_argument("--chapters",action="store_true")
    args=cli.parse_args()
    assert __debug__ and fitz.VersionBind=="1.26.5"
    info=read(OUT/"ready.json")
    if args.chapters:
        from folio_chapterset import PLAN as expected
        assert not args.pilot and args.mode=="gamma"
    else:
        expected=PILOT if args.pilot else PLAN
    assert info["plan"]==expected
    results={}
    for k,row in sorted(info["records"].items()):
        if row["status"]!="ok":
            results[k]={"status":row["status"]}
            continue
        folder=OUT/"outputs"/args.mode/k
        if not (folder/"run.json").is_file() and args.available:
            continue
        path=OUT/"score"/args.mode/(k+".json")
        stamp=sha((folder/"run.json").read_bytes())
        if not path.exists():
            result=inspect(k,row,args.mode,folder)
            pin(path,dict(input=stamp,record=result))
        else:
            cached=read(path)
            assert cached["input"]==stamp
            result=cached["record"]
        results[k]=result
        print(k,len(result["classes"]),result["auto"]["raw"],result["all"]["raw"],flush=True)
        fitz.TOOLS.store_shrink(90)
    for mode in ("auto","all"):
        counts=Counter()
        for obj in results.values():
            if "status" in obj:
                continue
            for cls,choice in zip(obj["classes"],obj[mode]["raw"],strict=True):
                counts[cls,choice]+=1
        print(mode,sum(counts.values()),sorted(counts.items()))
    if len(results)==72:
        print("Score",pin(OUT/("result-"+args.mode+".json"),results))

if __name__=="__main__":
    main()
