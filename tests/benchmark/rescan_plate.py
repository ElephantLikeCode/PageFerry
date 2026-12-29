"""Collect all three strata again, retaining every initial failure."""
from retry_reader import run as direct
from retry_reverse import run as reverse
from plate_study import *
def register(code,mode,study):
    builds=read(r/('build'+code+'.json'))
    group={k:m for k,m in study.items()if pair(k,m,mode)}
    assert len(group)==(32 if mode=='direct'else 29)
    cases={'direct':['n109'],'reverse':['n012','n108'],'mixed':[]}[mode]
    files={k:[sha(p.read_bytes())for p in pair(k,m,mode)]for k,m in group.items()}
    claimed={k:sha((base/mode/(k+'.measurement')).read_bytes())for k in group}
    sources=['rescan_plate.py','rescan_plate.mjs','retry_reader.py','retry_reverse.py','plate_study.py','plate_compare.py']
    jobs={}
    for ui in (True,False):
        if ui and not cases:continue
        file=('v0'+code+'.html')if ui else('test'+code+'.html')
        version=builds['app' if ui else 'test']
        assert version==sha((r/file).read_bytes())
        jobs[('rescreen'if ui else'repeat')+code+mode]=dict(kind=mode,pairs=cases if ui else list(group),
            build=file,version=version,ui=ui)
    plan=dict(jobs=jobs,files=files,original=claimed,study=sha((base/'arch.json').read_bytes()),
        code={p:sha((r/p).read_bytes())for p in sources})
    dest=base/('repeat'+code+'-'+mode+'.json')
    if not dest.is_file():assert not any((base/name).exists()for name in jobs)
    fixed(dest,plan)
    return plan,dest
def danger(plan,name,k):
    meta=read(base/'catalogue.json')['files'][k]
    file=base/name/(k+'.json')
    state=read(file);proof=file.with_suffix('.measurement')
    target=file.with_suffix('.pdf')
    assert state['app']==plan['jobs'][name]['version']and state['inputs']==plan['files'][k]and not state.get('net')
    assert bool(state['output'])==target.is_file()
    if state['output']:assert sha(target.read_bytes())==state['output']
    claim={r['old']-1:r['page']-1 for r in state['rows']}
    assert len(claim)==len(state['rows'])
    before=read(base/'mixed'/(k+'.measurement'))
    rows=[]
    for prior,m in zip(before['items'],meta['synthetic']['items']):
        assert m['i']==prior['i']and prior['status']==m['change']
        answered=claim.pop(m['i'],None)is not None
        rows.append(dict(kind=m['change'],old=prior.get('claim')is not None,offered=answered,
            written=bool(answered and state['output'])))
    assert len(rows)==len(before['items'])==len(meta['synthetic']['items'])
    out=dict(rows=rows,other=len(claim),output=state['output'],receipt=sha(file.read_bytes()),ms=state['ms'],
        outcome=state.get('runner')or ('refused'if state.get('err')else'ok'),phase='design'if int(k[-2:])<4 else'validation')
    fixed(proof,out)
    print(k,name,out['outcome'],len(rows),len(state['rows']),flush=True)
    return out
def run(code,mode,study):
    plan,path=register(code,mode,study)
    print(mode,sha(path.read_bytes()),flush=True)
    if 'prepare'in sys.argv:return
    results={}
    for name,job in plan['jobs'].items():
        results[name]={}
        for k in sorted(job['pairs'],key=lambda x:(x not in ['n109','n108','n012'],x)):
            file=base/name/(k+'.json')
            if not file.exists():
                subprocess.run([sys.executable,r/'ramcheck.py','3960','30500'],check=True,stdout=subprocess.DEVNULL)
                file.parent.mkdir(exist_ok=True)
                start=time.monotonic()
                try:
                    proc=subprocess.run(['node',r/'rescan_plate.mjs',name,k,code,mode],capture_output=True,timeout=740)
                    file.with_suffix('.log').write_bytes(proc.stdout+b'\n'+proc.stderr)
                    issue='noResult'if proc.returncode else''
                except subprocess.TimeoutExpired:issue='timeout'
                if issue and not file.exists():
                    assert not file.with_suffix('.pdf').exists()
                    fixed(file,dict(rows=[],inputs=plan['files'][k],err='runner',runner=issue,app=job['version'],output=None,ms=round((time.monotonic()-start)*1000)))
            reader={'direct':direct,'mixed':danger,'reverse':reverse}[mode]
            results[name][k]=reader(plan,name,k)
    assert register(code,mode,study)[0]==plan
    fixed(path.with_name(path.stem+'-scores.json'),dict(results=results,lock=sha(path.read_bytes())))
if __name__=='__main__':
    code=sys.argv[1]
    assert code.isdecimal()and 90<=int(code)<=99
    study=check()
    for m in ['reverse','mixed','direct']:
        if sys.argv[2]in ['prepare','all',m]:run(code,m,study)
