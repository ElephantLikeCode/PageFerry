"""Public GPL manuals. Network is only used in the explicit retrieval step."""
from pathlib import Path
import sys,os,json,time,hashlib,urllib.request,urllib.error,re
import acl_fetch as shared
from acl_fetch import here,sha,dump,read,pin
base=shared.base=here/'guides-cn'
series=['install','getting_started_in_kicad','kicad','cli','gerbview']
def files():
    docs={}
    pairs={}
    for index,section in enumerate(series):
        editions=['bullseye','bookworm','trixie'] if not index else ['7.0','8.0','9.0','10.0']
        for j,edition in enumerate(editions):
            k='zh'+str(index)+str(j)
            url=('https://www.debian.org/releases/'+edition+'/amd64/install.zh-cn.pdf'if not index else
                 'https://docs.kicad.org/'+edition+'/zh/'+section+'/'+section+'.pdf')
            docs[k]=dict(section=section,edition=edition,url=url)
            if j:pairs[k]=['zh'+str(index)+str(j-1),k]
    return docs,pairs
class OriginalOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        raise ValueError('not a direct PDF')
def original(k):return base/'raw'/(k+'.pdf')
def cohort():
    assert base.parent==here and base.resolve()==base and not base.is_symlink()
    docs,pairs=files()
    return pin(base/'selection.json',dict(series=series,books=docs,pairs=pairs,rules=sha(here/'guide_cn.md'),client=sha(Path(__file__))))
def fetch():
    cfg=cohort()
    rows={}
    client=urllib.request.build_opener(OriginalOnly())
    for label,info in sorted(files()[0].items()):
        url=info['url']
        assert re.fullmatch(r'https://(?:www\.debian\.org/releases|docs\.kicad\.org)/[A-Za-z0-9_/.-]+[.]pdf',url)and '..'not in url
        dst=original(label)
        if dst.exists():b=dst.read_bytes()
        else:
            req=urllib.request.Request(url,headers={'User-Agent':'PageFerry-guide-check/1.0','Accept':'application/pdf'})
            for attempt in range(3):
                try:
                    with client.open(req,timeout=70)as resp:
                        assert resp.status==200 and resp.url==url
                        b=resp.read(28000001)
                    break
                except (TimeoutError,urllib.error.URLError)as exc:
                    status=getattr(exc,'code',0)
                    print(label,'request',attempt+1,status,type(exc).__name__,flush=True)
                    if status in (404,410):
                        rows[label]=dict(status='missing',code=status)
                        break
                    if attempt>=2 or status in (429,401,403):raise
                    time.sleep(5*(attempt+1))
            time.sleep(1.2)
        if label in rows:continue
        if len(b)>28000000 or b[:5]!=b'%PDF-'or b'%%EOF'not in b[-3800:]:
            rows[label]=dict(status='unusable',n=len(b),sha=sha(b))
        else:
            rows[label]=dict(status='pdf',n=len(b),sha=pin(dst,b))
        print(label,rows[label]['status'],len(b),flush=True)
    print('retrieved',pin(base/'received.json',dict(selection=cfg,retrieved=rows)))
if __name__=='__main__':
    if sys.argv[1]=='select':print(cohort())
    elif sys.argv[1]=='retrieve':fetch()
