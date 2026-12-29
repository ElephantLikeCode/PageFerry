"""Public, small-sample reader excerpt check. Keep the downloaded dataset local."""
from fetch import *
import tarfile,io
dest=DATA/'qasper'
datafile=dest/'test.json'
url="https://qasper-dataset.s3.us-west-2.amazonaws.com/qasper-test-and-evaluator-v0.3.tgz"
def dataset():
    if datafile.exists():
        assert digest(datafile.read_bytes())==json.loads((dest/'metadata.json').read_text('utf8'))['json_sha']
        return
    dest.mkdir(exist_ok=True,parents=True)
    req=urllib.request.Request(url,headers={'User-Agent':'PageFerryResearch/0.5 (local edition robustness test)'})
    with urllib.request.urlopen(req,timeout=45)as res:
        assert res.geturl().split('/')[2]=='qasper-dataset.s3.us-west-2.amazonaws.com'
        b=res.read(32_000_001)
        assert len(b)<=32_000_000
    with tarfile.open(fileobj=io.BytesIO(b),mode='r:gz')as tf:
        files=[m for m in tf.getmembers() if m.isfile()and m.size<150_000_000 and 'test'in m.name.lower() and m.name.endswith('.json')]
        assert len(files)==1,[m.name for m in files][:6]
        raw=tf.extractfile(files[0]).read()
        data=json.loads(raw)
    assert isinstance(data,dict)
    info=dict(url=url,sha256=digest(b),json_sha=digest(raw),n=len(data),member=files[0].name)
    (dest/'metadata.json').write_text(json.dumps(info),'utf8')
    datafile.write_bytes(raw)
def chosen():
    dataset()
    rows=json.loads(datafile.read_text('utf8'))
    base=table()
    banned={source(base,k) for k in sorted(base,key=order)[:36]}
    keys=[k for k in rows if re.fullmatch(r'[0-9]{4}\.[0-9]{4,5}',k) and k not in banned]
    ids=sorted(keys,key=lambda k:order('qasper/'+k))[:24]
    assert len(ids)==24
    return {k:rows[k]for k in ids}
def file(k,v):
    assert re.fullmatch(r'[0-9]{4}\.[0-9]{4,5}',k)
    return dest/(k+v+'.pdf')
def fetch_selected():
    data=chosen()
    stamps=dest/'visits.ndjson'
    last=dest/'end'
    previous=[json.loads(l)for l in stamps.read_text('utf8').splitlines()]if stamps.exists()else[]
    if any(r.get('error')in (429,403)and time.time()-r['time']<3600 for r in previous):raise SystemExit('rate limit recorded')
    failures=0
    for i,k in enumerate(data):
        for v in ['v1','']:
            p=file(k,v)
            src='https://export.arxiv.org/pdf/'+k+v
            valid=next((r for r in previous if r['url']==src),None)
            if valid:
                if 'error'in valid:break
                assert p.is_file()and digest(p.read_bytes())==valid['sha256']
                continue
            if last.is_file():time.sleep(max(0,16+float(last.read_text())-time.time()))
            row=dict(index=i,url=src,time=time.time())
            try:
                req=urllib.request.Request(src,headers={'User-Agent':'PageFerryResearch/0.5 (small edition-alignment replication)'})
                with urllib.request.urlopen(req,timeout=45)as res:
                    assert urllib.parse.urlsplit(res.geturl()).hostname in ('export.arxiv.org','arxiv.org')
                    b=res.read(24_000_001)
                if len(b)>24_000_000 or not b.startswith(b'%PDF') or b'%%EOF' not in b[-8192:]:raise ValueError('unexpected PDF')
                row.update(sha256=digest(b),size=len(b))
                p.write_bytes(b)
                failures=0
            except urllib.error.HTTPError as e:row.update(error=e.code)
            except Exception as e:row.update(error=type(e).__name__)
            finally:
                last.write_text(str(time.time()))
                with stamps.open('a',encoding='utf8')as out:out.write(json.dumps(row)+'\n')
            print(i,v or 'latest',row.get('size')or row.get('error'),flush=True)
            if 'error'in row:
                failures+=1
                if row['error']in(403,429,'URLError')or failures>=3:raise SystemExit('stopped on errors')
                break
if __name__=='__main__':
    a=chosen()
    print('valid',len(a),list(next(iter(a.values()))),list(next(iter(a.values()))['qas'][0]['answers'][0]['answer']),flush=True)
    if '--pdf'in sys.argv:fetch_selected()
