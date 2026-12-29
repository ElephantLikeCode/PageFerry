"""List the public referee supplements on the fixed set of discussion pages."""
from pathlib import Path
import re,html,urllib.request as rq,urllib.parse as up,urllib.error as ue,time,sys,hashlib,json,os
from html.parser import HTMLParser
base=Path(__file__).resolve().parent
dst=Path(os.getenv("PF_LAB","local/round05")).resolve()/"open-review"
dst.mkdir(exist_ok=True,parents=True)
def sha(data):return hashlib.sha256(data).hexdigest()
def paths(name):return dst/name
def read(p):return json.loads(p.read_text(encoding="utf8"))
def save(p,d):p.write_text(json.dumps(d,ensure_ascii=True,separators=(',',':')),encoding='utf8')
def allowed(url):
    p=up.urlsplit(url)
    return bool(re.fullmatch(r'[a-z0-9-]+\.copernicus\.org',p.netloc) and p.scheme=='https'and not(p.query or p.fragment)and
        re.fullmatch(r'/(?:articles|preprints)/[a-zA-Z0-9./_-]+',p.path) and '..'not in p.path)
class Guard(rq.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,heads,url):
        if not allowed(url):raise ValueError("Outside the public archive")
        return super().redirect_request(req,fp,code,msg,heads,url)
opener=rq.build_opener(Guard())
def transfer(url,limit):
    if os.name=="nt" and os.getenv("PF_NATIVE_TLS","1")=="1":
        # The Windows system store knows this publisher's issuer.
        # Fail closed and evaluate the host before following any redirect.
        import subprocess
        for attempt in range(5):
            if not allowed(url):raise ValueError("Non-publisher destination")
            cmd=["curl.exe","-q","--silent","--show-error","--proto","=https",
                 "--max-time","80","--max-filesize",str(limit),"--write-out","\\n%{http_code} %{redirect_url}",
                 "--user-agent","PageFerryEvaluation/0.5 (PDF annotation interoperability)",url]
            proc=subprocess.run(cmd,capture_output=True,timeout=95)
            if proc.returncode:raise ValueError("Transfer "+str(proc.returncode))
            h,status=proc.stdout.rsplit(b"\n",1)
            code,nxt=status.decode("ascii").split(" ",1)
            if code in ('301','302','303','307','308') and allowed(nxt):
                url=nxt
                continue
            if code!="200":raise ue.HTTPError(url,int(code),"Status",{},None)
            return h,url
        raise ValueError("Too many redirects")
    req=rq.Request(url,headers={'User-Agent':'PageFerryEvaluation/0.5 (PDF annotation interoperability)'})
    with opener.open(req,timeout=60)as f:
        return f.read(limit+1),f.url
def get(url,file,limit):
    if not allowed(url):raise ValueError("URL")
    if file.exists():return file.read_bytes(),url
    stamp=dst/"last-get"
    if stamp.exists():time.sleep(max(0,3.5-(time.time()-float(stamp.read_text()))))
    try:
        h,location=transfer(url,limit)
        if not allowed(location):raise ValueError("Redirect")
        if h:
            if len(h)>limit:raise ValueError("Limit")
            if url.endswith(".pdf")and b'%PDF-'not in h[:200]:raise ValueError('Not PDF')
            if file.suffix=='.html' and b'<html'not in h[:8000].lower():raise ValueError('Not HTML')
            file.write_bytes(h)
            return h,location
        raise ValueError('Empty')
    finally:stamp.write_text(str(time.time()))
class Links(HTMLParser):
    def __init__(self,url):
        super().__init__();self.url=url;self.seen=set()
    def handle_starttag(self,t,attrs):
        if t in ('a','link','meta'):
            for k,v in attrs:
                if k not in ('href','content')or not v:continue
                p=up.urljoin(self.url,v.split('#')[0])
                if allowed(p):self.seen.add(p)
def extract(page,url):
    txt=page.decode('utf8',errors='replace')
    links=Links(url);links.feed(txt)
    # Some pages print an unlinked attachment URL.
    for a in re.findall(r'https://[a-z0-9-]+\.copernicus\.org/(?:preprints|articles)/[a-zA-Z0-9./_-]+\.pdf',html.unescape(txt)):
        if allowed(a):links.seen.add(a)
    return sorted(links.seen)
def scan():
    src=read(base/'discussion-links.json')
    idx=paths('index.json')
    pack=read(idx)if idx.is_file()else{}
    assert len(src)==len(set(src))==22
    for i,url in enumerate(src):
        k='review%02d'%i
        if k in pack:
            assert pack[k]['url']==url
            if 'status' in pack[k] and pack[k].get("referees"):continue
            if "--retry" not in sys.argv:continue
        try:
            page,location=get(url,paths(k+'.html'),5_000_000)
            links=extract(page,location)
            jump=[t for t in links if t.endswith("-discussion.html") and t!=location]
            if len(page)<3000 and len(jump)==1:
                page,location=get(jump[0],paths(k+"-discussion.html"),5_000_000)
                links=extract(page,location)
            supp=[v for v in links if re.search(r'-(?:RC|referee)[0-9]+-supplement\.pdf$',v,re.I)or re.search(r'/(?:tc|acp)d?-[0-9]+-C[0-9]+-[0-9]{4}-supplement\.pdf$',v,re.I)]
            finals=[v for v in links if re.fullmatch(r'/articles/[0-9]+/[0-9]+/[0-9]{4}/(?:[a-z]+-[0-9]+-[0-9]+-[0-9]{4}\.pdf)?',up.urlsplit(v).path)]
            relevant=[v for v in links if re.search(r'(?:-RC[0-9]+|supplement|discussion\.html|/articles/[0-9]+/[0-9]+/)',v,re.I)]
            save(paths(k+'-links.json'),relevant)
            pack[k]=dict(url=url,status='ok',at=location,page=sha(page),referees=supp,finals=finals)
            print(k,len(supp),len(finals),len(relevant),flush=True)
        except Exception as e:
            pack[k]=dict(url=url,error=getattr(e,'code',type(e).__name__),category=str(e)[:45]if isinstance(e,ValueError)else 'connection')
            print(k,pack[k]['error'],flush=True)
            if pack[k]['error']in (403,429):
                save(idx,pack);print('paused');return
        save(idx,pack)
if __name__=='__main__':scan()
