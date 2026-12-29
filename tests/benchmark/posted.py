"""Public article cohorts. No private data or cross-origin redirects."""
from pathlib import Path
from urllib.request import urlopen,Request,build_opener,HTTPRedirectHandler
from urllib.parse import urlsplit,quote
from urllib.error import HTTPError
from collections import Counter
import json,sys,hashlib,re,time
import fitz
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
r=Path(__file__).resolve().parent
base=r/'posted'
dest=base/'sources'
allowed={'AakashKumarNain/annotated_research_papers':'ea293a5651cbcb2ef753eb0d861070541d376b3d',
'fregu856/papers':'0ce5c574ef3947234cf4e308b00afd14ac124fe3'}
def sha(data):return hashlib.sha256(data).hexdigest()
def fixed(p,x):
    assert not p.is_symlink()and p.resolve().is_relative_to(base.resolve())
    raw=x if isinstance(x,bytes)else (json.dumps(x,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode()
    if not p.exists():
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb')as z:z.write(raw)
    assert p.read_bytes()==raw
def read(p):return json.loads(p.read_bytes())
def register():
    old=read(r/'posted-list.json')
    assert len(old)==32 and len({x['file']for x in old})==32
    assert all(m['ref']==allowed[m['repo']]and re.fullmatch(r'n[01][01]\d',m['id'])and
       m['file'].lower().endswith('.pdf')and m['file'].count('/')==1 and '..'not in m['file']and
       re.fullmatch(r'\d{4}\.\d{4,5}(?:v\d+)?',m['arxiv'])for m in old)
    fixed(base/'plan.json',dict(files=old,version=sha(Path(__file__).read_bytes()),source=sha((r/'posted-plan.txt').read_bytes())))
    return old
class Safe(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,hdr,newurl):
        u=urlsplit(newurl)
        if u.scheme!='https'or u.netloc!=urlsplit(req.full_url).netloc:raise ValueError('redirect')
        return super().redirect_request(req,fp,code,msg,hdr,newurl)
def fetch(x,tag):
    key=x['id'];directory=dest/key
    url='https://raw.githubusercontent.com/'+x['repo']+'/'+x['ref']+'/'+quote(x['file']) if tag=='annotated'else 'https://arxiv.org/pdf/'+(x['arxiv']if tag=='cited'else x['arxiv'].split('v')[0])
    result=directory/(tag+'.json');target=directory/(tag+'.pdf')
    if result.exists():
        meta=read(result)
        assert meta['url']==url
        if meta.get('sha256'):assert sha(target.read_bytes())==meta['sha256']
        return meta
    if tag=='current'and 'v'not in x['arxiv']:return dict(skipped=True)
    if target.exists():buf=target.read_bytes()
    else:
        interval=2 if tag=='annotated'else 16
        last=base/('last-github'if tag=='annotated'else'last-arxiv')
        if last.exists():time.sleep(max(0,interval+float(last.read_text())-time.time()))
        last.write_text(str(time.time()))
        t=time.monotonic()
        try:
            with build_opener(Safe()).open(Request(url,headers={'User-Agent':'PageFerryResearch/0.8 (public PDF compatibility study)'}),timeout=60)as resp:
                cap=28*1024*1024
                if resp.headers.get('Content-Length')and int(resp.headers['Content-Length'])>cap:raise ValueError('cap')
                buf=resp.read(cap+1)
                if len(buf)>cap:raise ValueError('cap')
                if not buf.startswith(b'%PDF-'):raise ValueError('format')
        except Exception as e:
            kind=e.code if isinstance(e,HTTPError)else str(e) if type(e)==ValueError else type(e).__name__
            print(key,tag,'unavailable',kind,flush=True)
            if kind in (403,429):raise SystemExit(5)
            if kind in [404,410,'format','cap']:fixed(result,dict(url=url,error=kind))
            return dict(error=kind)
        fixed(target,buf)
    result0=dict(url=url,sha256=sha(buf),bytes=len(buf))
    try:
        with fitz.open(stream=buf,filetype='pdf')as d:
            assert not d.needs_pass and len(d)<=160
            marks=Counter()
            per=Counter()
            for i in range(len(d)):
                for _,k,z in d.page_annot_xrefs(i):
                    if k in (fitz.PDF_ANNOT_LINK,fitz.PDF_ANNOT_POPUP):continue
                    marks[k]+=1;per[i]+=1
            result0.update(n=len(d),marks={str(k):v for k,v in marks.items()},marksOn=len(per),usable=any(k in marks for k in [0,2,3,4,5,6,7,8,9,10,11,13,15]))
    except Exception as e:result0.update(parse=type(e).__name__)
    fixed(result,result0)
    print(key,tag,result0.get('n'),len(buf)//1024,result0.get('marks',{}),flush=True)
    return result0
if __name__=='__main__':
    assert not base.is_symlink()
    base.mkdir(exist_ok=True)
    files=register()
    print('plan',sha((base/'plan.json').read_bytes()),flush=True)
    if sys.argv[1]=='plan':raise SystemExit
    selected=sys.argv[1]
    assert selected in ['pilot','widen','cited','current']
    pending=[]
    for x in files:
        if selected=='pilot'and int(x['id'][-2:])>=4:continue
        if selected=='widen'and not any(read(p).get('usable')for p in dest.glob(x['id'][:2]+'0[0-3]/annotated.json')):continue
        if selected in ('pilot','widen'):
            item=fetch(x,'annotated')
        else:
            z=dest/x['id']/'annotated.json'
            if not z.exists() or not read(z).get('usable'):continue
            item=fetch(x,selected)
        if item.get('error'):pending.append(x['id'])
    print('unavailable',pending,flush=True)
