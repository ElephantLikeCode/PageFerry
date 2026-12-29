"""Get the two published F1000Research versions once. Public GETs only.
No cookies, credentials or references to personal PDF files. Respect throttling.
"""
from reference_set import *
import subprocess,time,urllib.parse as up
def approved(t):
    if t.scheme!='https'or t.fragment or '..'in t.path:return False
    if t.netloc in ('www.f1000research.com','f1000research.com'):return t.path.startswith('/articles/')
    path=up.unquote(t.path)
    return t.netloc=='f1000research-files.f1000.com'and '..'not in path and bool(re.fullmatch(r'/manuscripts/[0-9]+/[^/\\\x00-\x1f]{1,330}\.pdf',path,re.I))
def transfer(pid,ver):
    assert re.fullmatch(r'[0-9]{1,2}-[0-9]{1,6}',pid)and ver in (1,2)
    path='/articles/'+pid+'/v'+str(ver)+'/pdf'
    url='https://f1000research.com'+path
    for follow in range(4):
        item=up.urlsplit(url)
        assert approved(item)
        arg=['curl.exe'if os.name=='nt'else'curl','-q','--silent','--show-error','--proto','=https',
           '--max-time','120','--max-filesize','58000000','--write-out','\n%{http_code} %{redirect_url}',
           '--user-agent','PageFerryEvaluation/0.7 (open research, PDF annotation interoperability)',url]
        raw=subprocess.run(arg,capture_output=True,timeout=136)
        out,sep,end=raw.stdout.rpartition(b'\n')
        if raw.returncode:return ('network-%d'%raw.returncode,None)
        status,_,redirect=end.decode('utf-8').partition(' ')
        if status in ['301','302','303','307','308']and redirect:
            dst=up.urlsplit(redirect)
            if not approved(dst):return 'redirect',None
            url=up.urlunsplit(dst._replace(path=up.quote(dst.path,safe='/%_.-')))
            time.sleep(3);continue
        if status!='200':return status,None
        if not out.startswith(b'%PDF-')or len(out)<1024:return 'not_pdf',None
        return 'ok',out
    return 'redirect',None
def run():
    plan=register()
    downloads=BOOK/'raw'
    downloads.mkdir(exist_ok=True)
    manifest=BOOK/'receipts.json'
    previous=rd(manifest)if manifest.exists()else{}
    def persist():
        path=BOOK/'receipt.tmp'
        path.write_text(json.dumps(previous,separators=(',',':'),sort_keys=True),encoding='utf8')
        path.replace(manifest)
    total=sum(z.get('bytes',0)for z in previous.values())
    failures=0
    for k,ref in sorted(plan.items()):
        for v in [1,2]:
            name=k+'_'+str(v)
            file=downloads/(name+'.pdf')
            prior=previous.get(name)
            if prior and prior['status']=='ok':
                assert pin(file)==prior['sha256']
                continue
            if prior and not prior['status'].startswith('network-')and prior['status']not in ('429','503','502','504','redirect'):continue
            if total>=760000000:raise ValueError('Maximum permitted storage')
            time.sleep(4)
            status,body=transfer(ref['id'],v)
            record=dict(status=status)
            if body:
                if file.exists():assert file.read_bytes()==body
                else:file.write_bytes(body)
                total+=len(body);failures=0
                record.update(sha256=pin(file),bytes=len(body))
            else:failures+=1
            previous[name]=record
            persist()
            print(name,status,round(total/1e6,2),'MB',flush=True)
            if status in ('429','401','403')or failures>=3:break
        if failures>=3 or (name in previous and previous[name]['status']in('429','401','403')):break
    counts=Counter(e['status']for e in previous.values())
    print('seen',len(previous),dict(counts),flush=True)
    if not counts['ok']and all(s in ('network-7','network-6','network-28')for s in counts):sys.exit(4)
    if len(previous)!=len(plan)*2:sys.exit(3)
if __name__=='__main__':run()
