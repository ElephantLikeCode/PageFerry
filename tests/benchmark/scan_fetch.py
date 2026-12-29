"""Read the frozen selection of OCR-D images and PAGE transcription boxes."""
from scan_sources import *
import time
from collections import defaultdict, Counter
from urllib.error import HTTPError
h=Path(__file__).parent
def order(key):return hashlib.sha256(('PageFerry/ocr/2026-12/'+key).encode()).hexdigest()
def choose():
    t=read(directory/'file-list.json')
    assert t['root']=='481f7235acfc1f78e88b3c2f22f551595c3f2032'
    items=t['items']
    parts=defaultdict(list)
    for path in items:
        if path.endswith('.tif'):
            assert re.fullmatch('data/[0-9A-Za-z_.-]+/OCR-D-IMG/OCR-D-IMG_[0-9]+[.]tif',path)
            parts[path.split('/')[1]].append(path)
    assert len(parts)==67 and sum(map(len,parts.values()))==348
    small=sorted([k for k,v in parts.items()if len(v)==4],key=order)[:12]
    other=sorted(k for k,v in parts.items()if len(v)>4)
    names=small+other;assert len(names)==14
    paths={}
    for i,b in enumerate(names):
        for j,p in enumerate(sorted(parts[b])[:4]):
            for f in (p,p.replace('OCR-D-IMG','OCR-D-GT-PAGE').replace('.tif','.xml')):
                paths['oc%02d-%d'%(i,j)+Path(f).suffix]=[f,*items[f]]
    for f in ['CITATION.cff','LICENSE.md','README.md']:paths[f]=[f,*items[f]]
    assert len(paths)==115 and all(t[1]<=8*1024*1024 for t in paths.values())
    cap=sum(v[1]for v in paths.values())
    assert cap<190*1024**2
    plan=dict(repo=repo,root=t['root'],terms=sha(h/'scan-plan.md'),files=paths)
    sel=directory/'chosen.json'
    if sel.exists():assert read(sel)==plan
    else:save(sel,plan)
    print(len(paths),round(cap/1024**2),sha(sel),flush=True)
    return plan
def get(plan):
    dest=directory/'source'
    dest.mkdir(exist_ok=True)
    fc=directory/'edition.json'
    if not fc.exists():
        d=json.loads(request('https://api.github.com/repos/'+repo+'/commits/481f7235acfc1f78e88b3c2f22f551595c3f2032',1_500_000))
        print('published identifiers',d['sha'],d['commit']['tree']['sha'],flush=True)
        assert plan['root']in (d['sha'],d['commit']['tree']['sha']) and re.fullmatch('[a-f0-9]{40}',d['sha'])
        save(fc,dict(repo=repo,commit=d['sha'],tree=plan['root']))
    commit=read(fc)['commit']
    assert re.fullmatch('[a-f0-9]{40}',commit)and read(fc)['tree']==plan['root']
    verified={}
    for name,(path,n,ref)in plan['files'].items():
        target=dest/name
        if not target.is_file():
            time.sleep(1.2)
            buf=request('https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+path,n)
            assert len(buf)==n
            assert hashlib.sha1(b'blob '+str(n).encode()+b'\x00'+buf).hexdigest()==ref
            target.write_bytes(buf)
        buf=target.read_bytes()
        assert len(buf)==n and hashlib.sha1(b'blob '+str(n).encode()+b'\x00'+buf).hexdigest()==ref
        verified[name]=sha(target)
        if len(verified)%8==0:print('verified',len(verified),flush=True)
    save(directory/'source.json',dict(repo=repo,commit=commit,source=verified,lock=sha(directory/'chosen.json')))
    print('complete',len(verified),sha(directory/'source.json'))
if __name__=='__main__':
    x=choose()
    if '--fetch'in sys.argv:get(x)
