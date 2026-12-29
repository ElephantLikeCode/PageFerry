"""Separate fixed-size downloads of 50 selected documents across 5 public reading collections."""
from reading_copies import *
from urllib.parse import quote
from urllib.request import Request,build_opener
from uji_letters import No
from collections import Counter
import fitz,unicodedata
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
limit=28*2**20
sources=base/'raw'
def choose():
    assert sha((here/'reading-collection.md').read_bytes())=='aa8c09f754ef800356e8f71ce6c618d08dea27b42506cdbfa1be36963004b268'
    samples={};ledgers={}
    for i,name in enumerate(authors):
        cat=base/f'catalog-{i}.json'
        v=read(cat)
        assert v['repo']==name and re.fullmatch(r'[a-f0-9]{40}',v['revision'])
        out=v['inventory']
        n=len(out)
        assert n==[17,5,9,46,138][i]
        assert sorted(out,key=lambda n:n['path'])==out
        steps=list(range(n))if n<=12 else [(2*k+1)*n//24 for k in range(12)]
        for j,idx in enumerate(steps):
            c=out[idx]
            assert c['path'].lower().endswith('.pdf')and '..'not in c['path']and not c['path'].startswith('/')
            assert c['size']>0 and re.fullmatch(r'[a-f0-9]{40}',c['git'])
            link='https://raw.githubusercontent.com/'+name+'/'+v['revision']+'/'+quote(c['path'])
            key='rc%d%02d'%(i,j)
            samples[key]=dict(url=link,git=c['git'],size=c['size'],index=idx)
        ledgers[str(i)]=dict(count=n,repo=name,rev=v['revision'],origin=sha(cat.read_bytes()),sample=steps)
    assert len(samples)==50
    record=dict(plan=sha((here/'reading-collection.md').read_bytes()),records=ledgers,files=samples)
    save(base/'selection.json',record)
    return samples
def download(url,path,domain,delay):
    assert url.startswith('https://'+domain+'/')and re.fullmatch('[a-z.]+',domain)
    assert path.resolve().is_relative_to(sources.resolve())and not path.is_symlink()
    if path.is_file():return path.read_bytes()
    last=base/('throttle-'+domain)
    if last.is_file():time.sleep(max(0,float(last.read_text())+delay-time.time()))
    last.write_text(str(time.time()))
    req=Request(url,headers={'User-Agent':'PageFerryResearch/0.8 (local reading-copy compatibility study)'})
    with build_opener(No).open(req,timeout=90)as r:
        assert r.geturl()==url and r.status==200
        if int(r.headers.get('Content-Length')or'0')>limit:raise ValueError('limit')
        v=r.read(limit+1)
        if len(v)>limit:raise ValueError('limit')
        if not v.startswith(b'%PDF-'):raise ValueError('format')
    return v
def cite(doc):
    all_=set()
    for i in range(min(2,len(doc))):
        for b in doc[i].get_text('blocks'):
            if b[6]!=0:continue
            t=unicodedata.normalize('NFKC',b[4])
            for m in re.finditer(r'(?i)\barxiv\s*:\s*(\d{4}\.\d{4,5}(?:v[1-9]\d?)?)\b',t):
                all_.add(m[1].lower())
    return sorted(all_)
def inspect(path):
    result={}
    try:
        with fitz.open(path)as d:
            result['n']=len(d)
            if not len(d)or len(d)>220 or d.needs_pass:
                result['exclude']='locked_or_size'
                return result
            result['citation']=cite(d)
            m=Counter();seen=Counter()
            for i in range(len(d)):
                for _,k,z in d.page_annot_xrefs(i):
                    if k in [fitz.PDF_ANNOT_LINK,fitz.PDF_ANNOT_POPUP]:continue
                    m[str(k)]+=1;seen[i]+=1
            result.update(marks=dict(m),pages=len(seen))
    except Exception as e:result['exclude']='parse-'+type(e).__name__
    return result
def get(k,v,mode):
    folder=sources/k
    file=folder/(mode+'.pdf')
    record=folder/(mode+'.json')
    if mode=='read':url=v['url']
    else:
        src=read(folder/'read.json')
        cite=src.get('citation')or[]
        if src.get('exclude')or len(cite)!=1:return dict(exclude='no_single_citation')
        if mode=='new'and 'v'not in cite[0]:return dict(exclude='same_link')
        label=cite[0]if mode=='paper'else cite[0].split('v')[0]
        assert re.fullmatch(r'\d{4}\.\d{4,5}(?:v[1-9]\d?)?',label)
        url='https://arxiv.org/pdf/'+label
    if record.exists():
        result=read(record)
        assert result['url']==url
        if 'sha256'in result:assert sha(file.read_bytes())==result['sha256']
        return result
    if mode=='read'and v['size']>limit:
        save(record,dict(url=url,exclude='limit'));return read(record)
    try:
        if mode!='read':
            # Reuse identical already downloaded public URLs.
            existing=[p for p in sources.glob('*/'+mode+'.json')if read(p)['url']==url and read(p).get('sha256')]
            existing+=[p for p in (here/'posted'/'sources').glob('*/*.json')if read(p).get('url')==url and read(p).get('sha256')]
        else:existing=[]
        if existing:
            b=existing[0].with_suffix('.pdf').read_bytes()
            assert sha(b)==read(existing[0])['sha256']
        elif mode=='read':b=download(url,file,'raw.githubusercontent.com',2.8)
        else:b=download(url,file,'arxiv.org',16)
    except Exception as e:
        code=e.code if isinstance(e,HTTPError)else(str(e)if type(e)==ValueError else type(e).__name__)
        if code in [403,429]:
            print('pause',k,code,flush=True);raise SystemExit(9)
        if code not in [404,410,'limit','format',301,302,307,308]:return dict(deferred=code)
        save(record,dict(url=url,exclude=str(code)));return read(record)
    if mode=='read':
        assert len(b)==v['size']and len(b)<=limit
        assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==v['git']
    save(file,b)
    result=dict(url=url,sha256=sha(b),size=len(b),**inspect(file))
    save(record,result)
    return result
def main():
    selected=choose()
    print('sample',sha((base/'selection.json').read_bytes()),len(selected),sum(x['size']for x in selected.values())//2**20,flush=True)
    for mode in sys.argv[1:]:
        assert mode in ['read','paper','new']
        pending=[];seen={}
        for k,v in sorted(selected.items()):
            z=get(k,v,mode)
            seen[k]=z
            if z.get('deferred'):pending.append(k)
            print(k,mode,z.get('n'),sum(z.get('marks',{}).values()),len(z.get('citation',[])),z.get('exclude')or z.get('deferred')or'-',flush=True)
            fitz.TOOLS.store_shrink(95)
        print('pending',pending,flush=True)
        if pending:raise SystemExit(3)
        save(base/(mode+'-all.json'),seen)
if __name__=='__main__':main()
