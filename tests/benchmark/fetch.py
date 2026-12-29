"""Fetch a limited, seeded sample of the public arXivEdits test set.
Run only when allowed to download from arXiv. Never uploads inputs.
No paper bytes are included with the reported measurements.
"""
import pathlib,json,hashlib,re,urllib.request,urllib.parse,urllib.error,sys,time,os
from pathlib import Path
DATA=Path(os.environ.get("PF_LAB","local/round05")).resolve()
sample=DATA/'arXivEdits/data/sentence_alignment/test.json'
raw=DATA/'papers'
def digest(x):return hashlib.sha256(x if isinstance(x,bytes) else x.encode('utf8')).hexdigest()
def order(x):return digest("pageferry-20261227/"+x)
def table():
    return json.loads(sample.read_text(encoding="utf8"))
def source(data,k):
    id=data[k]["arxiv_link"].split('/abs/')[-1]
    assert re.fullmatch(r'(?:[A-Za-z.-]+/[0-9]{7}|[0-9]{4}\.[0-9]{4,5})',id),id
    return id
def pdfpath(k,v):
    if not re.fullmatch('[a-zA-Z0-9.-]+',k) or '..'in k:raise ValueError
    return raw/(k+'v'+v+'.pdf')
def fetch(n,host):
    raw.mkdir(exist_ok=True)
    if host not in ('export.arxiv.org','arxiv.org'):raise ValueError()
    data=table()
    last=raw/'last'
    book=raw/'downloads.ndjson'
    logged=[json.loads(l) for l in book.read_text().splitlines()]if book.is_file()else []
    recent=[y for y in logged if y.get('error') in (429,403)]
    if recent and time.time()-recent[-1]['time']<3600:raise SystemExit('Rate limit recorded, stopped.')
    done={a['url']for a in logged if 'error'in a}
    errors=0
    for i,k in enumerate(sorted(data,key=order)[:n]):
        id=source(data,k)
        for v in ['1','2']:
            path=pdfpath(k,v)
            if path.is_file():continue
            url='https://'+host+'/pdf/'+id+'v'+v
            if url in done:break
            if last.exists():time.sleep(max(0,16+float(last.read_text())-time.time()))
            row=dict(idx=i,k=k,v=v,url=url,time=time.time())
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'PageFerryResearch/0.5 (small edition-alignment replication)'})
                with urllib.request.urlopen(req,timeout=38)as resp:
                    b=resp.read(24_000_001)
                    row['final']=resp.geturl()
                if len(b)>24_000_000 or b'%PDF-' not in b[:180] or b'%%EOF' not in b[-8192:]:
                    raise ValueError('unsupported response')
                row.update(bytes=len(b),sha256=digest(b))
                path.write_bytes(b)
                errors=0
            except urllib.error.HTTPError as e:row.update(error=e.code)
            except Exception as e:row.update(error=type(e).__name__)
            finally:
                last.write_text(str(time.time()))
                with book.open('a',encoding='utf8') as f:f.write(json.dumps(row)+'\n')
            print(i,k,v,row.get('bytes')or row.get('error'),flush=True)
            if 'error'in row:
                errors+=1
                if row['error'] in (429,403)or errors>=3 or row['error']=='URLError':raise SystemExit('stopped on errors')
                break
if __name__=='__main__':fetch(int(sys.argv[1]),sys.argv[2])
