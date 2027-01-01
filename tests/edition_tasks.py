"""Read each copy with two PDF libraries, using the actual original marks."""
from pathlib import Path
from verify_site import mupdf,pdfium
import json,sys,hashlib

def digest(blob):return hashlib.sha256(blob).hexdigest()
def verify(site,source,folder):
    state=json.loads((folder/'results.json').read_bytes())
    assert not state['errors'] and len(state['ledger'])in (4,12)
    n=0
    for key,record in state['ledger'].items():
        ui,document,width=key.split('-')
        assert ui in ('zh','en') and document in ('zh','en')
        assert width in ('320','390','1280')
        for entry in record.values():
            if not isinstance(entry,dict):continue
            assert entry['overflow']<=1 and not entry['out'], (key,entry)
        assert record['edition']==digest((site/("en" if ui=="en" else "")/"index.html").read_bytes())
        a,b=[(source/(document+"-"+v+".pdf")).read_bytes() for v in ('draft','revision')]
        assert record['inputs']==[digest(a),digest(b)]
        raw=(folder/(key+".pdf")).read_bytes()
        assert digest(raw)==record['copy']
        previous=mupdf(a)[1]
        assert len(previous)==3 and previous==pdfium(a)
        expected=sorted((p,w,t.replace("18","12"),s) for p,w,t,s in previous)
        assert sum('18' in t for _,_,t,_ in previous)==1
        pages,marks=mupdf(raw)
        assert (pages,[])==mupdf(b)
        assert marks==pdfium(raw)==expected
        n+=len(marks)
    print(len(state['ledger']),"copies",n,"marks, bylines and notes verified with both readers")

if __name__=="__main__":
    if not __debug__:raise SystemExit("Run with Python assertions on")
    verify(*map(Path,sys.argv[1:]))
