"""Placement on raster-only pages, seven configurations plus a prior
version. Inputs and version pins are fixed before running any program.
Gamma is a local disposable guest only. No private originals.
"""
from run import *
from scan_stage import groups,directory
from cloner_modes import execute
import gamma_local,gamma_review
from gamma_review import Client
import math,gc
methods=['pf058','pf066','fixed','align','exactmap','cloner','maforn','gamma']
apps=dict(pf058=['release-test.html','54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2'],pf066=['test66.html','512f4e841bd57ee7974f518f04498713be8dcafa33014f971e3a0cc743beb098'])
def seal():
    assert DATA==directory and DATA.name=='scans'
    info=read(DATA/'ready.json');plan=read(DATA/'chosen.json')
    assert info['source']==sha(DATA/'source.json')
    assert sha(HERE/'scan_stage.py')==info['code']and plan['terms']==sha(HERE/'scan-plan.md')
    assert all(sha(DATA.parent/file)==expected for file,expected in apps.values())
    index={}
    for g in groups:
        for d,files,sigs in available(g):
            spec=info['inputs'][d.name]
            assert spec['inputs']==sigs and sha(d/'lock.json')==spec['lock']and spec['truth']==sha(d/'truth.json')
            assert re.fullmatch(r'oc[0-9]{2}-'+g,d.name)
            index[d.name]=spec
    assert len(index)==len(info['inputs'])==70
    code={k:sha(HERE/k)for k in ['scan_engine.py','scan_score.py','run.py','match.mjs','cloner_modes.py']}
    code.update(gamma=sha(Path(gamma_local.__file__)),client=sha(Path(gamma_review.__file__)))
    stamp=dict(ready=sha(DATA/'ready.json'),methods=methods,groups=groups,apps=apps,code=code,goal='body ID and correct page, highlight vertices within 0.1 pt, author and paint reported independently')
    lock=DATA/'before.json'
    if lock.exists():assert read(lock)==stamp
    else:
        assert not list(DATA.glob('outputs/*/*/run.json'))
        save(lock,stamp)
    print(len(index),len(groups),sum(x['n']for x in index.values()),sha(lock),flush=True)
    return index
def gamma_case(out,files,client,log):
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    gamma_local.dest=out
    for n in range(2):
        try:
            if client is None:client=Client()
            _,flags=client.replace('raw',*files)
            save(out/'flags.json',flags)
            log['flags']=dict(Counter(flags.values()))
            return client
        except HTTPError as h:
            if h.code not in [409,507]or n:raise
            log['repeat']=h.code
            client=None;time.sleep(5)
def compare(name,pin):
    assert name in methods
    client=None
    if name in apps:os.environ['PF_TEST']=str(DATA.parent/apps[name][0])
    for g in groups:
        for d,files,sigs in available(g):
            assert pin[d.name]['inputs']==sigs
            out=DATA/'outputs'/name/d.name
            out.mkdir(exist_ok=True,parents=True)
            f=out/'run.json'
            if f.is_file():
                assert read(f)['input_sha256']==sigs
                continue
            pause=out/'paused.json'
            if pause.exists():assert read(pause)['until']<=time.time()
            subprocess.run([sys.executable,HERE/'ramcheck.py','3880'if name in apps else '3180','7600'],check=True,stdout=subprocess.DEVNULL)
            start=time.monotonic()
            row=dict(tool=name,key=d.name,input_sha256=sigs)
            try:
                if name in apps:row.update(runpf(name,files,sigs,out))
                elif name in ['fixed','cloner','maforn']:row.update(cli(name,files,out))
                elif name in ['align','exactmap']:
                    row['exit']=execute(files,out,'exact'if name=='exactmap'else'page_box')
                    if row['exit']:raise RuntimeError('cloner')
                elif name=='gamma':client=gamma_case(out,files,client,row)
                if name not in apps and not(out/'raw.pdf').is_file():raise RuntimeError('missing')
                row['ok']=True
            except HTTPError as e:
                if e.code in (403,429):
                    until=math.ceil(time.time()+float(e.headers.get('Retry-After')or 3600))
                    save(pause,dict(until=until,code=e.code));print('paused',until,flush=True);sys.exit(4)
                row.update(ok=False,error='HTTPError',code=e.code)
                client=None
            except Exception as e:
                row.update(ok=False,error=type(e).__name__)
            assert all(sha(p)==z for p,z in zip(files,sigs))
            row['out']={p.name:sha(p)for p in out.iterdir()if p.name in ['positions.json','raw.pdf','suggested.pdf','flags.json']}
            row['sec']=round(time.monotonic()-start,2)
            save(f,row);print(name,d.name,row.get('error','ok'),row['sec'],flush=True)
            gc.collect()
if __name__=='__main__':
    pin=seal()
    for code in sys.argv[1:]:compare(code,pin)
