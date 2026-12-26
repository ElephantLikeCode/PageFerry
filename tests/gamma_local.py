"""Optional, independent replay against a separate local Gamma installation.
Creates a temporary guest session only when explicitly invoked. Imports only
the included synthetic PDFs and the generated fictional departments.
No user documents, URLs, existing accounts, or private keys are required.
Run from the project root after test:ui and test:sections. PyMuPDF required.
"""
from collections import Counter
from hashlib import sha256
from http.cookiejar import CookieJar
from pathlib import Path
from time import monotonic, sleep
from urllib.request import (build_opener, ProxyHandler, HTTPCookieProcessor,
                            Request, HTTPRedirectHandler)
import json
import fitz
from sections import generate, compare
from shuffle import lines, under

SERVER="http://127.0.0.1:19041"
dest=Path("qa/gamma-local")

class LocalOnly(HTTPRedirectHandler):
    def redirect_request(self,*args):
        raise RuntimeError("Local Gamma server attempted a redirect")

def sha(path):
    return sha256(path.read_bytes()).hexdigest()

class LocalGamma:
    def __init__(self):
        self.client=build_opener(ProxyHandler({}),LocalOnly(),HTTPCookieProcessor(CookieJar()))
        if not self.api("/health").get("ok"):
            raise RuntimeError("Expected a healthy local Gamma server")
        self.api("/login-guest","POST",{})
        if not self.api("/session").get("is_guest"):
            raise RuntimeError("Anonymous workspace was not created")
    def api(self,path,method="GET",obj=None,pdf=None):
        headers={"Origin":SERVER}
        if pdf:
            marker="----Compare"+sha(pdf)[:18]
            headers["Content-Type"]="multipart/form-data; boundary="+marker
            body=(f'--{marker}\r\nContent-Disposition: form-data; name="file"; filename="{pdf.name}"\r\nContent-Type: application/pdf\r\n\r\n').encode()+pdf.read_bytes()+f'\r\n--{marker}--\r\n'.encode()
        elif obj is not None:
            body=json.dumps(obj).encode()
            headers["Content-Type"]="application/json"
        else:
            body=None
        with self.client.open(Request(SERVER+"/api"+path,headers=headers,data=body,method=method),timeout=120) as reply:
            data=reply.read()
        return data if data.startswith(b"%PDF-") else json.loads(data)
    def replace(self,key,old,new):
        page=self.api("/pages","POST",{"title":"PageFerry test "+key})["id"]
        root="/pages/"+page
        def attach(pdf,method):
            up=self.api("/uploads","POST",pdf=pdf)
            spec={k:up[k] for k in ("doc_id","source_url")}
            return up["doc_id"],self.api(root+"/attachment",method,{**spec,"original_filename":pdf.name})
        old_id,_=attach(old,"POST")
        self.api("/import/pdf-annotations","POST",{"block_id":page,"doc_id":old_id})
        _,doc=attach(new,"PUT")
        if doc.get("relocation_error"):
            raise RuntimeError("The server reported a relocation error")
        job=doc.get("job")
        if job:
            deadline=monotonic()+180
            while job.get("state","running") in {"running","pending","queued","stopping","waiting"}:
                if monotonic()>deadline:raise TimeoutError("Gamma job failed to finish")
                sleep(.4)
                job=self.api("/jobs/"+job["id"])
            if job.get("error") or job.get("state") not in {"done","success","succeeded","completed","finished"}:
                raise RuntimeError("Relocation did not complete")
        blocks=[self.api("/blocks/"+page+"/subtree")["block"]]
        flags={}
        while blocks:
            b=blocks.pop()
            blocks.extend(b.get("children",[]))
            p=b.get("properties",{}).get("pdf_position")
            if p:flags[len(flags) if key=="desk" else b["content"]]="lost" if p.get("lost") else "approx" if p.get("approx") else "plain"
        exported=self.api(root+"/export-pdf")
        if not isinstance(exported,bytes):raise RuntimeError("Expected a PDF export")
        pdf=dest/(key+".pdf")
        pdf.write_bytes(exported)
        with fitz.open(pdf) as out,fitz.open(new) as blank:
            assert [p.get_text() for p in blank]==[p.get_text() for p in out]
        return pdf,flags

def score_desk(path):
    # Source comments repeat in two languages. Each pair of candidate
    # phrases is unique. Check both against actual painted glyph centers.
    book=json.loads(Path("examples/desk.json").read_text(encoding="utf-8"))
    with fitz.open("examples/desk-old.pdf") as a,fitz.open(path) as output:
        seen=set()
        tally=Counter()
        for p in output:
            text=lines(p)
            for note in p.annots():
                if not note.vertices:continue
                v=note.vertices
                span=under(text,[fitz.Quad(v[t:t+4]).rect for t in range(0,len(v),4)])
                def covers(s):
                    boxes=p.search_for(s)
                    return boxes and span and under(text,boxes)==span
                hits=[(i,key) for i,(_,old,new) in enumerate(book)
                      for key,phrase in [("other_owner",old),("correct",new)] if covers(phrase)]
                if len(hits)!=1 or hits[0][0] in seen:
                    tally["unidentified"]+=1
                    continue
                i,key=hits[0]
                seen.add(i)
                pg=a[i]
                source=next(pg.annots())
                assert source.info["subject"]==book[i][0]
                tally[key]+=1
                tally["author_kept"]+=int(note.info["title"]==source.info["title"])
                tally["type_kept"]+=int(note.type[1]==source.type[1])
                tally["comment_kept"]+=int(note.info["content"]==source.info["content"])
                tally["subject_kept"]+=int(note.info["subject"]==source.info["subject"])
        tally["missing"]=len(book)-len(seen)
        return dict(tally)

def main():
    dest.mkdir(exist_ok=True,parents=True)
    sections=dest/"sections"
    generate(sections)
    fixtures={"desk":(Path("examples/desk-old.pdf"),Path("examples/desk-new.pdf")),
              "sections":(sections/"old.pdf",sections/"new.pdf")}
    expected=json.loads(Path("docs/review03.json").read_text(encoding="utf8"))["original_files"]
    for key,pair in fixtures.items():
        if [sha(p) for p in pair]!=expected[key]:
            raise RuntimeError("The bundled example or generated input differs. Match the documented versions and compare hashes first.")
    app=LocalGamma()
    results={}
    for key,(old,new) in fixtures.items():
        pdf,flags=app.replace(key,old,new)
        results[key]={"gamma":score_desk(pdf) if key=="desk" else compare(sections,pdf,flags),
                      "flags":Counter(flags.values()),"input":[sha(old),sha(new)],"output":sha(pdf)}
    our_desk=Path("qa/desk-approved.pdf")
    if our_desk.exists():results["desk"]["pageferry_each"]=score_desk(our_desk)
    for mode in ["batch","each"]:
        other=Path("qa/departments")/(mode+".pdf")
        if other.exists():results["sections"]["pageferry_"+mode]=compare(sections,other)
    report=json.dumps(results,ensure_ascii=False,indent=2)
    print(report)
    (dest/"replay.json").write_text(report+"\n",encoding="utf8")
if __name__=="__main__":main()
