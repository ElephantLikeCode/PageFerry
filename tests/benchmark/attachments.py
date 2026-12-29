"""Read public referee PDF supplements linked from the fixed discovery pages.
Only aggregate counts and URLs are saved in the shareable index. No names,
references to local paths, text extracts or comments go into the report.
"""
from discussion import *
from collections import Counter
import fitz
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
TYPES={'Highlight','StrikeOut','Underline','Squiggly'}
def inspect(blob):
    found=Counter();replies=0;marked=0
    with fitz.open(stream=blob,filetype='pdf')as pdf:
        if not pdf.is_pdf or pdf.needs_pass:raise ValueError('restricted')
        for page in pdf:
            for a in page.annots():
                reply=bool(a.irt_xref)
                name=a.type[1]
                if reply:
                    replies+=1
                    continue
                found[name]+=1
                if name in TYPES:
                    try:marked+=int(bool(a.vertices and len(a.vertices)%4==0))
                    except Exception:pass
        return dict(pages=len(pdf),objects=dict(found),marks=marked,replies=replies)
def gather():
    papers=read(paths('index.json'))
    assert len(papers)==22
    work={}
    for k,r in papers.items():
        for url in r.get('referees',[]):
            assert re.search(r'(?:-RC[0-9]+|-C[0-9]+-[0-9]{4})-supplement\.pdf$',url,re.I)
            work.setdefault(url,[]).append(k)
    target=paths('attachments.json')
    data=read(target)if target.is_file()else{}
    size=0;seen=set()
    for url,keys in sorted(work.items()):
        uid="rf"+sha(url.encode())[:12]
        note=dict(url=url,sources=keys)
        file=paths(uid+'.pdf')
        if uid in data:
            rec=data[uid]
            if 'sha'in rec:
                assert rec["url"]==url and sha(file.read_bytes())==rec['sha']
                size+=rec["bytes"];seen.add(rec['sha'])
                continue
            if '--retry'not in sys.argv:continue
        try:
            if size>=640_000_000:raise ValueError("archive_limit")
            blob,at=get(url,file,52_000_000)
            size+=len(blob)
            digest=sha(blob)
            summary=inspect(blob)
            rec=dict(**note,at=at,sha=digest,bytes=len(blob),**summary,duplicate=digest in seen)
            seen.add(digest)
            print(keys[0],uid,rec['pages'],rec['marks'],rec['objects'],flush=True)
            del blob
        except Exception as e:
            rec=dict(**note,error=getattr(e,'code',type(e).__name__))
            print(keys[0],uid,rec['error'],flush=True)
            if rec['error'] in (403,429):
                data[uid]=rec;save(target,data);print('paused');return
        data[uid]=rec;save(target,data)
    print('total',len(data),len(seen),sum(int(t.get("marks",0))for t in data.values()if not t.get("duplicate")),size,flush=True)
if __name__=='__main__':gather()
