"""Public release PDFs only. Run without --download to fix the selection."""
from pathlib import Path
import re,json,hashlib,sys,os,time,subprocess
from urllib.parse import urlparse
here=Path(__file__).resolve().parent
root=Path(os.environ.get('PF_FIRST','local/round05')).resolve()/'shelf'
def sha(b):return hashlib.sha256(b).hexdigest()
def keep(f,s):
    data=s if isinstance(s,bytes)else json.dumps(s,ensure_ascii=True,sort_keys=True,separators=(',',':')).encode()
    assert f.parent.resolve().is_relative_to(root.resolve())and not f.is_symlink()
    if not f.exists():f.write_bytes(data)
    assert f.read_bytes()==data
def known():
    seq=[]
    def github(v):
        k={'1.1':'Release','1.3':'realese-1.3','1.4':'release-1.4','2.0':'release-2.0'}[v]
        size={'1.1':14719428,'1.3':17863050,'1.4':25583834,'2.0':87751976}[v]
        return ('https://github.com/criwits/missing-pdf/releases/download/'+k+'/missing-'+v+'.pdf',size)
    for a,b in [('1.1','1.3'),('1.4','2.0')]:
        seq.append(dict(series='missing',editions=[a,b],items=[list(github(v))for v in (a,b)]))
    seq.append(dict(series='NumPy',editions=['1.17','1.18'],items=[['https://numpy.org/doc/'+v+'/numpy-user.pdf',0]for v in ('1.17','1.18')]))
    for name in ['R-intro','R-data','R-admin','R-exts','R-lang','R-ints']:
        seq.append(dict(series=name,editions=['release','devel'],items=[
            ['https://cran.r-project.org/doc/manuals/r-'+v+'/'+name+'.pdf',0]for v in ('release','devel')]))
    return {'sh%02d'%i:item for i,item in enumerate(seq)}
def prepare():
    root.mkdir(parents=True,exist_ok=True)
    docs=known()
    assert len(docs)==9
    for k,d in docs.items():
        for a,n in d['items']:
            p=urlparse(a)
            assert p.scheme=='https'and p.port==None and p.netloc in ['github.com','numpy.org','cran.r-project.org']
            assert p.path.endswith('.pdf')and not p.query and '..'not in p.path
    item=root/'chosen.json'
    if not item.is_file():assert not list((root/'outputs').glob('*/*/run.json'))
    keep(item,dict(books=docs,plan=sha((here/'shelf.md').read_bytes()),runner=sha(Path(__file__).read_bytes())))
    print(len(docs),sha(item.read_bytes()),flush=True)
    return docs
def fetch(at,total):
    for i in range(4):
        info=urlparse(at)
        assert info.scheme=='https' and info.port is None
        assert info.netloc in ('github.com','numpy.org','cran.r-project.org','release-assets.githubusercontent.com','objects.githubusercontent.com')
        time.sleep(3.2)
        args=['curl.exe'if os.name=='nt'else'curl','-q','--silent','--show-error','--max-filesize',str(total or 28000000),
              '--max-time','124','--proto','=https','--write-out','\n%{http_code} %{redirect_url}',at]
        step=subprocess.run(args,capture_output=True,timeout=138)
        buf,sep,b=step.stdout.rpartition(b'\n')
        code,space,loc=b.partition(b' ')
        if code in (b'403',b'429',b'401'):return None,'denied'+code.decode()
        if step.returncode:return None,'curl'+str(step.returncode)
        if code==b'200'and not loc:
            if total and total!=len(buf):return None,'length'
            if b'%PDF-'not in buf[:64]or b'%%EOF'not in buf[-2048:]:return None,'incomplete'
            return buf,'ok'
        if code in (b'302',b'301',b'303',b'307',b'308')and loc:
            at=loc.decode()
        else:return None,'http'+code.decode()
    return None,'redirect'
def download():
    docs=prepare()
    work=root/'raw'
    work.mkdir(exist_ok=True)
    banned=set()
    output={}
    for key,record in docs.items():
        pair=[]
        for i,(address,n) in enumerate(record['items']):
            host=urlparse(address).netloc
            dest=work/(key+'-'+str(i)+'.pdf')
            if dest.is_file():
                payload=dest.read_bytes();state='ok'
            elif host in banned:
                payload=None;state='deferred'
            else:
                payload,state=fetch(address,n)
            entry=dict(address=address,result=state)
            if payload:
                assert not n or len(payload)==n
                keep(dest,payload)
                entry.update(size=len(payload),sha256=sha(payload))
                del payload
            if state.startswith('denied'):banned.add(host)
            pair.append(entry)
            print(key,i,state,entry.get('size'),flush=True)
        output[key]=pair
    keep(root/'editions.json',dict(selection=sha((root/'chosen.json').read_bytes()),items=output))
if __name__=='__main__':
    if '--download'in sys.argv:download()
    else:prepare()
