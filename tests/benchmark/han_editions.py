"""Official GFDL Chinese lshort releases. No prose or personal files.
Research copies stay in the local laboratory. Use only published releases.
"""
from pathlib import Path
import hashlib,json,subprocess,os,sys,time
BASE=Path(__file__).resolve().parent
HOME=Path(os.environ.get('PF_FIRST','local/round05')).resolve()
ROOT=HOME/'hanbook'
SIZE={'5.05-rev1':1397268,'5.05-rev2':1400341,'5.05-rev3':1410235,
      '5.11':1417864,'6.0':1433226,'6.01':1049683,'6.02':1452490,
      '6.03':1472258,'6.04':1473039,'6.05':1472327}
def url(k):
    assert k in SIZE
    return 'https://github.com/CTeX-org/lshort-zh-cn/releases/download/v'+k+'/lshort-zh-cn.pdf'
def inp(k):
    assert k in SIZE
    return ROOT/'raw'/('v'+k+'.pdf')
def sign(z):return hashlib.sha256(z).hexdigest()
def save(p,v):
    s=json.dumps(v,ensure_ascii=True,sort_keys=True,separators=(',',':')).encode()
    if p.exists():assert p.read_bytes()==s
    else:p.write_bytes(s)
def pull():
    import urllib.parse
    records={}
    for k,n in SIZE.items():
        f=inp(k)
        f.parent.mkdir(exist_ok=True,parents=True)
        if f.exists():buf=f.read_bytes()
        else:
            at=url(k)
            for j in range(3):
                address=urllib.parse.urlsplit(at)
                assert address.scheme=='https' and address.netloc in ('github.com','release-assets.githubusercontent.com','objects.githubusercontent.com')
                step=subprocess.run(['curl.exe'if os.name=='nt'else'curl','-q','--fail','--silent','--show-error','--max-filesize',str(n),
                    '--max-time','80','--proto','=https','--write-out','\n%{http_code} %{redirect_url}',at],capture_output=True,timeout=91)
                if step.returncode:
                    print('failed',k,step.returncode);sys.exit(3)
                buf,sep,b=step.stdout.rpartition(b'\n');code,space,loc=b.partition(b' ')
                if code==b'200'and not loc:break
                assert code in (b'302',b'301',b'303',b'307') and loc
                at=loc.decode()
            time.sleep(1.6)
        assert len(buf)==n and buf.startswith(b'%PDF-')and b'%%EOF'in buf[-400:]
        if not f.exists():f.write_bytes(buf)
        records[k]=dict(bytes=n,sha256=sign(buf),address=url(k))
        print(k,n,sign(buf)[:12],flush=True)
    save(ROOT/'editions.json',records)
def count():
    import fitz
    for k in SIZE:
        with fitz.open(inp(k))as d:
            index=[a[2]for a in d.get_toc()if '索引'in a[1]or'索引'in a[1].replace(' ','')]
            pages=[(p.number,len(p.get_links()),len(p.get_text()),len(p.get_text('blocks'))) for p in list(d)[-8:]]
            print(k,len(d),len(d.get_toc()),index,pages[:1],pages[-2:])
if __name__=='__main__':
    if '--check'in sys.argv:count()
    else:pull()
