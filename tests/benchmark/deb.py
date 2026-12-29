"""Official, versioned Debian release notes. No other sources, no redirects to unapproved domains."""
from fetch import *
from gold import *
dest=DATA/'debian'
languages="de en es fr it ja nl pl pt pt_BR zh_CN".split()
def pair(l):
    return [dest/(l+'-'+v+'.pdf')for v in ['bookworm','trixie']]
def download():
    dest.mkdir(exist_ok=True,parents=True)
    log=dest/'receipts.json'
    data=read(log)if log.exists()else{}
    for lang in languages:
        for i,path in enumerate(pair(lang)):
            if path.exists():
                assert sha(path)==data[path.name]['hash'];continue
            name=({'pt_BR':'pt-br','zh_CN':'zh-cn'}.get(lang,lang)if i==0 else lang)
            variants=[name]+([lang]if name!=lang else [])
            for n in variants:
                rel=['bookworm/amd64','trixie'][i]
                url='https://www.debian.org/releases/'+rel+'/release-notes.'+n+'.pdf'
                try:
                    req=urllib.request.Request(url,headers={'User-Agent':'PageFerry public document annotation tests, bounded manual retrieval'})
                    with urllib.request.urlopen(req,timeout=40)as res:
                        assert urllib.parse.urlsplit(res.geturl()).hostname=='www.debian.org'
                        b=res.read(22000000)
                    assert b.startswith(b'%PDF')and len(b)<22000000
                    with fitz.open(stream=b,filetype='pdf')as d:
                        pages=len(d)
                        assert pages and not d.needs_pass
                    path.write_bytes(b)
                    data[path.name]=dict(hash=digest(b),url=url,pages=pages,size=len(b))
                    print(path.name,pages,len(b),flush=True)
                    break
                except Exception as e:
                    data[path.name]=dict(url=url,error=type(e).__name__,status=getattr(e,'code',''))
                    print(path.name,'absent',getattr(e,'code',type(e).__name__),flush=True)
                finally:
                    dump(log,data);time.sleep(3)
if __name__=='__main__':download()
