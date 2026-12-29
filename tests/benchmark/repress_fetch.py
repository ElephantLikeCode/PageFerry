"""Draw a disjoint panel of 12 OCR-D works, without testing trial outputs."""
from scan_sources import *
from scan_fetch import order
from collections import defaultdict,Counter
from pathlib import Path
from urllib.error import HTTPError
import time
h=Path(__file__).parent
prior=directory
directory=basedir/'repress'
def choose():
    directory.mkdir(exist_ok=True)
    inventory=read(prior/'file-list.json')
    assert inventory['root']=='481f7235acfc1f78e88b3c2f22f551595c3f2032'
    files=inventory['items']
    images=defaultdict(list)
    for k in files:
        if k.endswith('.tif'):
            assert re.fullmatch('data/[0-9A-Za-z_.-]+/OCR-D-IMG/OCR-D-IMG_[0-9]+[.]tif',k)
            images[k.split('/')[1]].append(k)
    allworks=sorted((k for k,v in images.items()if len(v)==4),key=order)
    works=allworks[40:52]
    old=read(prior/'chosen.json')
    assert len(works)==12
    assert not set(works)&{x[0].split('/')[1]for x in old['files'].values()if x[0].endswith('.tif')}
    second=read(basedir/'press/chosen.json')
    assert not set(works)&{x[0].split('/')[1]for x in second['files'].values()}
    third=read(basedir/'bindery/chosen.json')
    assert not set(works)&{x[0].split('/')[1]for x in third['files'].values()}
    picks={}
    for num,k in enumerate(works):
        for j,p in enumerate(sorted(images[k])):
            for f in (p,p.replace('OCR-D-IMG','OCR-D-GT-PAGE').replace('.tif','.xml')):
                picks['oc%02d-%d'%(num,j)+Path(f).suffix]=[f,*files[f]]
    cap=sum(v[1]for v in picks.values())
    print('new works',len(works),'files',len(picks),'MiB',round(cap/1024**2,1),'largest',max(t[1]for t in picks.values()),flush=True)
    assert len(picks)==96 and all(t[1]<=18*1024*1024 for t in picks.values())
    assert cap<250*1024**2
    plan=dict(repo=repo,root=inventory['root'],terms=sha(h/'repress-plan.md'),prior=sha(prior/'chosen.json'),second=sha(basedir/'press/chosen.json'),third=sha(basedir/'bindery/chosen.json'),files=picks)
    f=directory/'chosen.json'
    if f.exists():assert read(f)==plan
    else:save(f,plan)
    print(sha(f),flush=True)
    return plan
def get(plan):
    dest=directory/'source'
    dest.mkdir(exist_ok=True)
    edition=read(prior/'source.json')
    commit=edition['commit']
    assert commit=='481f7235acfc1f78e88b3c2f22f551595c3f2032'
    verified={}
    hashes=set(read(prior/'source.json')['source'].values())|set(read(basedir/'press/source.json')['source'].values())
    hashes.update(read(basedir/'bindery/source.json')['source'].values())
    for name,(path,n,ref)in plan['files'].items():
        target=dest/name
        if not target.is_file():
            for attempt in range(3):
                time.sleep(1.25+4*attempt)
                try:
                    buf=request('https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+path,n)
                    break
                except HTTPError as e:
                    if e.code in (403,429)or e.code<500 or attempt==2:raise
            assert len(buf)==n and hashlib.sha1(b'blob '+str(n).encode()+b'\x00'+buf).hexdigest()==ref
            target.write_bytes(buf)
        buf=target.read_bytes()
        assert len(buf)==n and hashlib.sha1(b'blob '+str(n).encode()+b'\x00'+buf).hexdigest()==ref
        verified[name]=sha(target)
        assert verified[name]not in hashes
        hashes.add(verified[name])
        if len(verified)%8==0:print('verified',len(verified),flush=True)
    save(directory/'source.json',dict(repo=repo,commit=commit,source=verified,lock=sha(directory/'chosen.json')))
    print('complete',len(verified),sha(directory/'source.json'))
if __name__=='__main__':
    x=choose()
    if '--fetch'in sys.argv:get(x)
