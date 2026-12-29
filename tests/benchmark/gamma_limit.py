"""Sensitivity experiment, same local Gamma web app, strictest exposed
relocation settings. Fresh anonymous loopback guest only. No identifiers
or PDF contents are stored with the score table. All experimental outputs
are separate from the default runs. Rate limits stop the driver.
"""
from run import *
from gamma_review import Client, solve
import gamma_local, gamma_review, grade, shutil, math
from urllib.error import URLError
settings={'relocateMinMatch':100,'relocateExactChars':60}
limits={'min_match':1.,'exact_chars':60}
allow={'round05':['confirm','reviews','reviewneg','short','shortneg'],'reserve':['reviews','reviewneg'],'fresh':['hold'],'final50':['hold']}
root=DATA/'gamma-limit'
class Strict(Client):
    def __init__(self):
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        self.checks=0
        super().__init__()
        assert self.api('/session').get('is_guest')
        result=self.api('/prefs/profile','PATCH',{'set':settings})
        assert all(result['value'].get(k)==v for k,v in settings.items())
        self.check()
    def check(self):
        view=self.api('/prefs/profile')['value']
        assert all(view.get(k)==v for k,v in settings.items())
    def api(self,path,method='GET',obj=None,pdf=None):
        result=super().api(path,method,obj,pdf)
        if isinstance(result,dict)and(path.startswith('/jobs/')or path.endswith('/attachment')and method=='PUT'):
            q=result.get('job')or result
            for k in ('params','result'):
                body=q.get(k)
                if isinstance(body,dict)and any(t in body for t in limits):
                    assert all(body.get(t)==v for t,v in limits.items())
                    self.checks+=1
        return result
def lock():
    assert DATA.name in allow
    root.mkdir(exist_ok=True)
    papers={}
    for g in allow[DATA.name]:
        for d,files,sigs in available(g):
            assert d.name not in papers
            j=read(d/'lock.json')
            assert j['personal']==False and sha(d/'truth.json')==j['gold']
            papers[d.name]=dict(inputs=sigs,receipt=sha(d/'lock.json'),group=g,n=j['n'])
    assert papers
    codecs={s:sha(HERE/s)for s in ['grade.py','run.py','gold.py']}
    codes=dict(codecs,driver=sha(Path(__file__)),app=sha(Path(gamma_local.__file__)),client=sha(Path(gamma_review.__file__)))
    pin=dict(settings=settings,limits=limits,groups=allow[DATA.name],inputs=papers,code=codes)
    f=root/'before.json'
    if f.exists():assert read(f)==pin
    else:
        assert not list(root.glob('outputs/*/*/run.json'))
        save(f,pin)
    print(DATA.name,len(papers),sum(i['n']for i in papers.values()),sha(f),flush=True)
    return pin
def run_one(f,record,client,files,sigs,name):
    times=record.setdefault('attempts',[])
    if record.get('wait',0)>time.time():raise SystemExit('rate limit active')
    for attempt in range(2):
        out=f.parent/('guest-%02d'%len(times))
        out.mkdir()
        tick=time.monotonic()
        row={};times.append(row)
        try:
            if client is None:client=Strict()
            client.check()
            n=client.checks
            _,blocks,initial=solve(*files,name,out,client)
            assert [sha(k)for k in files]==sigs
            client.check()
            row['evidence']=client.checks-n
            save(out/'flags.json',[dict(note=m['content'].strip(),status=initial[m['id']])for m in blocks])
            row['ok']=True
            for k in ('flags.json','raw.pdf','suggested.pdf'):shutil.copyfile(out/k,f.parent/k)
        except HTTPError as e:
            row.update(ok=False,error='HTTPError',status=e.code)
            if e.code in (429,403):
                seconds=float(e.headers.get('Retry-After')or 3600)
                record['wait']=math.ceil(time.time()+seconds)
                row['throttle']=seconds
        except (TimeoutError,URLError,RuntimeError,ConnectionError)as e:
            row.update(ok=False,error=type(e).__name__)
        row['sec']=round(time.monotonic()-tick,2)
        if row.get('throttle')is not None:
            save(f.parent/'paused.json',record)
            print(name,'pause',row['throttle'],flush=True);sys.exit(4)
        if attempt==0 and row.get('status')in(409,507):
            client=None
            continue
        record.update(ok=row['ok'],sec=sum(x['sec']for x in times),out={k.name:sha(k)for k in f.parent.iterdir()if k.name in ('flags.json','raw.pdf','suggested.pdf')and k.is_file()})
        if not row['ok']:record['error']=row['error']
        save(f,record);break
    return client
def work(pin):
    client=None
    grade.DATA=root
    (root/'scores').mkdir(exist_ok=True)
    for group in allow[DATA.name]:
        for d,files,sigs in available(group):
            n=d.name
            assert pin['inputs'][n]['inputs']==sigs and pin['inputs'][n]['receipt']==sha(d/'lock.json')
            out=root/'outputs'/'gamma'/n
            out.mkdir(exist_ok=True,parents=True)
            f=out/'run.json'
            if not f.exists():
                subprocess.run([sys.executable,HERE/'ramcheck.py','3910','5600'],stdout=subprocess.DEVNULL,check=True)
                paused=out/'paused.json'
                rec=read(paused)if paused.exists()else dict(key=n,tool='gamma',settings=settings,input_sha256=sigs)
                client=run_one(f,rec,client,files,sigs,n)
            rec=read(f);assert rec['settings']==settings and rec['input_sha256']==sigs
            for k,v in rec['out'].items():assert v==sha(out/k)
            print(group,n,rec['ok'],rec['sec'],rec['attempts'][-1].get('evidence'),flush=True)
            final=root/'scores'/(n+'-gamma.json')
            if not final.exists():
                with fitz.open(files[1])as doc:res=grade.grade_one(d,'gamma',doc,{})
                save(final,res)
            assert len(read(final)['rows'])==3*pin['inputs'][n]['n']
if __name__=='__main__':
    pin=lock()
    if '--run'in sys.argv:work(pin)
