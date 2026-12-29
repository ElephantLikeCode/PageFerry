"""Read the public, versioned OCR-D GT release inventory. No user files."""
from pathlib import Path
import json,hashlib,urllib.request,re,os,sys
basedir=Path(os.environ.get('PF_FIRST','local/round05')).resolve()
directory=basedir/'scans'
repo='OCR-D/OCR-D-GT-VD-SBB'
def read(f):return json.loads(f.read_bytes())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def save(f,x):f.write_text(json.dumps(x,sort_keys=True,separators=(',',':')),encoding='ascii')
def request(url,limit):
    assert url.startswith(('https://api.github.com/repos/'+repo+'/','https://raw.githubusercontent.com/'+repo+'/'))
    req=urllib.request.Request(url,headers={'User-Agent':'PageFerry-Research/0.6 Scanned document verification'})
    with urllib.request.urlopen(req,timeout=40)as resp:
        return resp.read(limit+1)
def inspect():
    directory.mkdir(exist_ok=True)
    path=directory/'file-list.json'
    if not path.exists():
        data=json.loads(request('https://api.github.com/repos/'+repo+'/git/trees/481f7235acfc1f78e88b3c2f22f551595c3f2032?recursive=1',8_000_000))
        assert not data['truncated']and re.fullmatch('[a-f0-9]{40}',data['sha'])
        save(path,dict(root=data['sha'],items={d['path']:[d['size'],d['sha']]for d in data['tree']if d['type']=='blob'}))
    ans=read(path);t=ans['items']
    paths={k:l[0]for k,l in t.items()if k.endswith(('.tif','.jpg','.png'))}
    print(sha(path),ans['root'],len(t),len(paths))
    print(list(paths.items())[:2]);print([k for k in t if k.endswith('.xml')][:2]);print(list(t)[:7])
    if paths:print(min(paths.values()),max(paths.values()),round(sum(paths.values())/1e6))
if __name__=='__main__':inspect()
