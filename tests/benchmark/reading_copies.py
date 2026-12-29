"""Register public reading collections. Fetch only GitHub manifests, never code."""
from pathlib import Path
from lecture_sources import pull
from urllib.error import HTTPError
import time,json,hashlib,re,sys
here=Path(__file__).resolve().parent
base=here/'copies'
authors=["au1206/paper_annotations","akjindal53244/latest-ml-highlighted-papers-and-notes","Machine-Learning-Tokyo/papers-with-annotations","joaopalmeiro/annotated-papers","shreyansh26/Annotated-ML-Papers"]
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_bytes())
def save(p,v):
    assert p.resolve().is_relative_to(base.resolve())and not p.is_symlink()
    b=v if isinstance(v,bytes)else(json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(',',':'))+'\n').encode()
    if not p.exists():
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb')as f:f.write(b)
    assert sha(p.read_bytes())==sha(b)
def inventory():
    base.mkdir(exist_ok=True)
    for i,name in enumerate(authors):
        path=base/f'catalog-{i}.json'
        host='https://api.github.com/repos/'+name
        commit=base/f'ref-{i}.json'
        try:
            if not commit.exists():
                head=json.loads(pull(host+'/commits/HEAD',1700000))
                ref=head['sha']
                assert re.fullmatch('[a-f0-9]{40}',ref)
                save(commit,dict(name=name,ref=ref))
                time.sleep(1.7)
            ref=read(commit)['ref']
            assert read(commit)['name']==name and re.fullmatch('[a-f0-9]{40}',ref)
            if not path.exists():
                tree=json.loads(pull(host+'/git/trees/'+ref+'?recursive=1',3900000))
                assert tree['sha']==ref and not tree['truncated']
                data=[dict(path=f['path'],size=f['size'],git=f['sha'])for f in tree['tree']if
                      f['path'].lower().endswith('.pdf')and f.get('type')=='blob'and f['mode']in ['100644','100755']]
                save(path,dict(repo=name,revision=ref,inventory=sorted(data,key=lambda r:r['path'])))
                time.sleep(1.7)
            out=read(path)['inventory']
            print(i,name,ref,len(out),sum(a['size']for a in out)//1024//1024,flush=True)
            print([o['path'][:65]for o in out[:3]],flush=True)
        except HTTPError as e:
            print(i,'unavailable',e.code,flush=True)
            if e.code in (403,429):raise SystemExit(9)
            if e.code not in (404,410,502,503,504):raise
if __name__=='__main__':inventory()
