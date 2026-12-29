"""Download the dependency sources needed for locally reopening output.
Only uses HTTPS for upstream software, with no local file input."""
from pathlib import Path,PurePosixPath
import hashlib,re,tarfile,urllib.request,sys,json
from urllib.parse import urlparse
root=Path(__file__).resolve().parent/'zotero-module'
LOCK={'structured-document-text':'7963c11faac4595be3bbe86b7574704a22c67bed','document-worker':'ce942b01a54c0dedc343799a0f1f1221f01cbb74','pdf.js':'f4d05caed86bd38f6ccd2171dbbd5cb832d72912'}
objects={'structured-document-text/package.json':'e4522234a477f2ceb68f92892a215c1682f6ca7c',
         'pdf.js/external/qcms/qcms.js':'9cd35a1ec8359df06253f96d124b153aad938b77',
         'pdf.js/external/qcms/qcms_utils.js':'11d35351eef7c275cdbf544316595e9601281aa7',
         'src/pdf/annotations/read.js':'0ee7a1fea8a99ac438072c8c7617571de0a06a60','src/pdf/pdfassembler.js':'2114f40df330874d2f8da16f056951bd439a3f3f',
        'package.json':'75cd71853423301d49deb030b83cc1c60a2fdc6d','pdf.js/package.json':'836348265acb841323b39050f23fea03c50bf033'}
def fetch(repo):
    assert repo in LOCK
    app=repo=='document-worker'
    folder=root if app else root/repo
    seen=0;n=0;m=0
    remote='https://codeload.github.com/zotero/'+repo+'/tar.gz/'+LOCK[repo]
    req=urllib.request.Request(remote,headers={'User-Agent':'PageFerry offline PDF reader test'})
    with urllib.request.urlopen(req,timeout=100)as response:
        assert response.status==200 and urlparse(response.geturl()).hostname=='codeload.github.com'
        with tarfile.open(fileobj=response,mode='r|gz')as files:
            for member in files:
                entry=PurePosixPath(member.name)
                assert entry.parts[0]==repo+'-'+LOCK[repo] and not entry.is_absolute()and '..'not in entry.parts
                path='/'.join(entry.parts[1:])
                if path.startswith('test/')and n>10:break
                if not member.isfile():continue
                if not (path in ('external/brotli/decode.js','external/qcms/qcms.js','external/qcms/qcms_utils.js','external/jbig2/jbig2.js','external/openjpeg/openjpeg.js') or path.startswith('src/')and path.endswith(('.js','.mjs','.json'))or path in ('LICENSE','LICENSE.md','package.json','package-lock.json','COPYING')):continue
                if path=='package-lock.json'and not app:continue
                assert re.fullmatch('[.a-zA-Z0-9_@/-]+',path)
                assert 0<=member.size<15*1024*1024
                here=folder/path;out=here.relative_to(root).as_posix()
                assert here.resolve()==here and root in here.parents and not here.is_symlink()
                here.parent.mkdir(parents=True,exist_ok=True)
                data=files.extractfile(member).read()
                if out in objects:
                    key=hashlib.sha1(('blob '+str(len(data))+'\0').encode()+data).hexdigest()
                    assert key==objects[out],out
                    m+=1
                n+=1;seen+=len(data)
                assert seen<100*1024*1024 and n<2800
                if not here.exists():
                    with here.open('xb')as f:f.write(data)
                else:assert here.read_bytes()==data
    assert (folder/'package.json').is_file()and n>12 and m==(1 if repo=='structured-document-text'else 3)
    print(repo,LOCK[repo],n,seen,m,flush=True)
if __name__=='__main__':
    for repo in sys.argv[1:]or LOCK:fetch(repo)
