"""Local orthography resource, originally fetched from the pinned
CMUdict Git blob. This keeps only ASCII entries and their hyphenated
forms, not pronunciations, frequency or example phrases. Include license.
"""
from pathlib import Path
import hashlib,re,sys,urllib.request
home=Path(__file__).resolve().parent
ref='74790861f652b15e4ac49015a90074ad62a27690'
repo='https://raw.githubusercontent.com/cmusphinx/cmudict/'+ref+'/'
blobs={'cmudict.dict':'2c0411740cce3e2026a80b90b650d5f6a7258164','LICENSE':'81a0ae8ec00962d2ccce9f93c1dcb17d3cb57abb'}
def gitcheck(t,d):
    return hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()==d
def pin(f,value):
    assert f.resolve()==f and not f.is_symlink()
    if not f.exists():
        with f.open('xb')as out:out.write(value)
    if f.read_bytes()!=value:raise RuntimeError('resource changed')
    print(f.name,len(value),hashlib.sha256(value).hexdigest())
def get(src,name):
    f=src/name
    if not f.exists()and '--fetch'in sys.argv:
        url=repo+name
        with urllib.request.urlopen(url,timeout=65)as reply:
            assert reply.geturl()==url
            t=reply.read(4100000)
        assert gitcheck(t,blobs[name])
        pin(f,t)
    t=f.read_bytes()
    assert gitcheck(t,blobs[name])
    return t
def build(src,dest):
    assert src.resolve()==src and dest.resolve()==dest
    src.mkdir(exist_ok=True,parents=True)
    dest.mkdir(exist_ok=True,parents=True)
    notice=get(src,'LICENSE')
    full=get(src,'cmudict.dict')
    words=sorted({s.split(b' ',1)[0]for s in full.splitlines()if re.fullmatch(b'[a-z-]+',s.split(b' ',1)[0])})
    assert len(words)==118489
    packed=b' '.join(words)+b'\n'
    pin(dest/'cmu-en-words.dat',packed)
    pin(dest/'cmu-en-license.txt',notice)
if __name__=='__main__':build(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
