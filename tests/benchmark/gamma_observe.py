"""Complete measurement of Gamma modes without ever mixing independent runs.
Keep every accepted first raw export. If validation stopped before flags could
be collected, rerun through the same offline app and score both flag modes
on that second export exclusively. Author attribution can change with the
local guest workspace. No PDF contents or guest IDs enter these receipts.
"""
from gamma_control import RecordedClient,signature,compare
from gamma_review import solve
from native_score import *
import gamma_local,shutil
from urllib.error import URLError
def delta(a,b):
    u=signature(a);v=signature(b)
    def strip(rows):return sorted(t[:2]+t[3:]for t in rows)
    return dict(first=len(u),repeated=len(v),same=u==v,apartFromAuthor=strip(u)==strip(v))
def submit(group):
    assert group in ('cleanfront','cleandup')
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    dst=DATA/('observed-'+group+'.json')
    log=read(dst)if dst.exists()else{}
    jobs=list(available(group))
    assert jobs and all((DATA/'outputs/gamma'/d.name/'run.json').exists()for d,f,s in jobs)
    client=None
    for d,files,sigs in jobs:
        primary=DATA/'outputs/gamma'/d.name
        old=primary/'run.json';run=read(old)
        assert run['input_sha256']==sigs
        result=DATA/'outputs/gamma_observed'/d.name
        result.mkdir(exist_ok=True,parents=True)
        metadata=result/'run.json'
        if metadata.exists():
            r=read(metadata)
            assert r['source']==sha(old)and r['input_sha256']==sigs
            for key,code in r['out'].items():assert sha(result/key)==code
            if r['ok']:continue
            raise RuntimeError('interrupted case needs inspection')
        before=log.get(d.name)
        if before:
            assert before['source']==sha(old)
            if before.get('waitUntil',0)>time.time():
                print('paused',d.name,int(before['waitUntil']-time.time())+1,flush=True);sys.exit(4)
        else:before=dict(source=sha(old),attempts=[])
        record=log[d.name]=before
        first=primary/'raw.pdf'
        accepted=first.is_file() and sha(first)==run.get('out',{}).get('raw.pdf')
        if accepted:
            record['first']=sha(first)
            record['check']=compare(first,files[1])
        if run.get('ok'):
            assert accepted
            for f in ('raw.pdf','flags.json','suggested.pdf'):
                assert sha(primary/f)==run['out'][f]
            mode=primary
        else:
            if 'pause'in run:
                raise RuntimeError('resolve local wait receipt before continuing')
            assert run.get('error')in {'AssertionError','HTTPError','URLError','TimeoutError','RemoteDisconnected'}
            if run['error']=='AssertionError':assert accepted and record['check']['text']
            # One temporary guest for a run. Rotate only after the workspace
            # reports that a file already exists or the space is exhausted.
            for num in range(2):
                folder=result/('attempt-%02d'%len(record['attempts']))
                if folder.exists():raise RuntimeError('prior attempt has not closed')
                folder.mkdir()
                tick=time.perf_counter()
                attempt={};record['attempts'].append(attempt);save(dst,log)
                try:
                    if client is None:client=RecordedClient()
                    _,rows,first_flags=solve(*files,d.name,folder,client)
                    save(folder/'flags.json',[dict(note=z['content'].strip(),status=first_flags[z['id']])for z in rows])
                    mode=folder
                    attempt['ok']=True
                    break
                except (HTTPError,URLError,TimeoutError,ConnectionError)as e:
                    code=e.code if isinstance(e,HTTPError)else type(e).__name__
                    attempt['failure']=code
                    delay=e.headers.get('Retry-After')if isinstance(e,HTTPError)else None
                    if code in (403,429):
                        record['waitUntil']=int(time.time())+(int(delay)if delay and delay.isdigit()else 900)+4
                        print('paused',d.name,code,delay,flush=True);sys.exit(4)
                    if code in (409,507)and not num:
                        client=None
                        time.sleep(4);continue
                    print('stopped',d.name,code,flush=True);sys.exit(2)
                finally:
                    attempt['sec']=round(time.perf_counter()-tick,2);save(dst,log)
        raw=first if accepted else mode/'raw.pdf'
        if raw!=mode/'raw.pdf':
            record['delta']=delta(raw,mode/'raw.pdf')
        record['modes']=sha(mode/'raw.pdf')
        record['usedOriginal']=accepted
        assert [sha(f)for f in files]==sigs and sha(old)==record['source']
        members={}
        for path,name in [(raw,'raw.pdf'),(mode/'raw.pdf','visible.pdf'),(mode/'flags.json','flags.json'),(mode/'suggested.pdf','suggested.pdf')]:
            out=result/name
            if not out.exists():shutil.copyfile(path,out)
            assert sha(path)==sha(out)
            members[name]=sha(out)
        data=dict(tool='gamma_observed',ok=True,input_sha256=sigs,out=members,source=sha(old),sec=run.get('sec',0),key=d.name)
        save(metadata,data)
        record['observed']=sha(metadata)
        save(dst,log)
        print('modes',d.name,accepted,record.get('delta','original'),flush=True)
        fitz.TOOLS.store_shrink(90);gc.collect()
    print('checked',len(log),'original',sum(z['usedOriginal']for z in log.values()),flush=True)
if __name__=='__main__':submit(sys.argv[1])
