"""Pin public course sources before opening PDF contents.
Software product lines and software engineering slides. See the original
projects and contributors in README.md. Both CC BY-SA 4.0.
"""
from uji_letters import *
sources=[["TUBS-ISF/Course-on-Software-Product-Lines-Slides","46fdcd910cd8fe53c7a0f4efb613e95bfabddc98"],["SoftVarE-Group/Software-Engineering-2021-2022","0219cd080a14ccaee84fd3e616ebb958b88fa30d"]]
def pull(link,limit):
    assert link.startswith('https://api.github.com/repos/')or link.startswith('https://raw.githubusercontent.com/')
    request=urllib.request.Request(link,headers={'User-Agent':'PageFerry academic PDF tests/1.0'})
    with urllib.request.build_opener(No).open(request,timeout=80)as res:
        assert res.geturl()==link and res.status==200
        b=res.read(limit+1)
    if len(b)>limit:raise ValueError('size cap')
    return b
def choose():
    for idx,(name,sha1)in enumerate(sources):
        dst=base/('public%d.json'%idx)
        if not dst.exists():
            data=json.loads(pull('https://api.github.com/repos/'+name+'/git/trees/'+sha1+'?recursive=1',3000000))
            assert data['sha']==sha1 and not data['truncated']
            docs={e['path']:dict(bytes=e['size'],digest=e['sha'])for e in data['tree']if
                 e['type']=='blob'and e['path'].lower().endswith('.pdf')and e.get('mode')in ('100644','100755')}
            emit(dst,dict(id=name,rev=sha1,docs=docs))
        docs=read(dst)['docs']
        from collections import Counter
        print(idx,len(docs),Counter(k.rsplit('/',1)[0]for k in docs))
        for k in sorted(docs)[:12]:print(k,docs[k]['bytes']//1024)
if __name__=='__main__':choose()
