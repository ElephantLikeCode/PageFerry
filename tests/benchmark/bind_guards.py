"""Read original open-review references without modifying their ledger.
Uses exactly run.run, grade.collect and registered match.mjs with each
current implementation. A rerun on earlier materials, NOT a new holdout.
"""
import run as test,grade,sys,re,subprocess,os,json
from pathlib import Path
from collections import defaultdict,Counter
base=test.HERE
D=base/'role_rechecks'
source=test.DATA
assert source==base/'reserve' and not source.is_symlink()
D.mkdir(exist_ok=True)
mh=test.read(base/'paragraphD/experiment.json')
def save(f,x):
    b=(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
    if not f.exists():f.write_bytes(b)
    assert f.read_bytes()==b
tests=['reviews','reviewneg']
methods={'pf099':Path('qa/test.html').resolve(),'pfprobe':base/'paragraphD/qa/test.html'}
inputs={split:list(test.available(split))for split in tests}
assert all(len(z)==16 for z in inputs.values())
def allow(split,limit=''):
    for d,files,signatures in inputs[split]:
        if limit and not re.fullmatch(limit,d.name):continue
        assert signatures==[test.sha(f)for f in files]
        yield d,files,signatures
def spec():
    data={}
    for m,path in methods.items():
        key='base'if m=='pf099'else'staged'
        data[m]=test.sha(path)
        assert data[m]==mh[key]['qa']
    names={d.name:dict(trial=g,signature=test.sha(d/'lock.json'),pdf=sigs,reference=test.sha(d/'truth.json')) for g in tests for d,files,sigs in allow(g)}
    assert len(names)==32
    save(D/'before.json',dict(qa=data,all=names,scripts={k:test.sha(base/k)for k in ['run.py','grade.py','match.mjs','bind_guards.py']}))
    return data
test.DATA=grade.DATA=D;grade.folder=D/'scores';test.available=grade.available=allow
def launch(study):
    data=spec()
    if study=='register':print('locked',test.sha(D/'before.json'));return
    for g in tests:
        for d,files,sigs in allow(g):
            for m,path in methods.items():
                if study not in ('all',m):continue
                log=D/'outputs'/m/d.name/'run.json'
                if not log.exists():
                    subprocess.run([sys.executable,base/'ramcheck.py','3700','34500'],check=True,stdout=subprocess.DEVNULL)
                    os.environ['PF_TEST']=str(path)
                    test.run([m],g,d.name)
                r=test.read(log)
                assert r['input_sha256']==sigs and (not r['ok'] or r['qa']==data[m])
    if study not in ('all','grade'):return
    out={};info={}
    for group in tests:
        subprocess.run([sys.executable,base/'ramcheck.py','3201','21800'],check=True,stdout=subprocess.DEVNULL)
        rows=grade.collect(group,list(methods))
        n=sum(test.read(d/'lock.json')['n']for d,_,_ in allow(group))
        assert len(rows)==n*6
        for d,_,sigs in allow(group):
            for m in methods:
                f=D/'outputs'/m/d.name/'run.json';z=test.read(f)
                assert z['input_sha256']==sigs and (not z['ok']or z['qa']==data[m])
                info[m+'/'+d.name]=dict(session=test.sha(f),score=test.sha(D/'scores'/(d.name+'-'+m+'.json')))
        dest=out[group]=defaultdict(lambda:defaultdict(Counter))
        for r in rows:
            name='negative'if r['truth']=='abstain'else'positive'
            v=dest[name][r['method']]
            v['n']+=1;v[r['result']]+=1
            v['placed']+=bool(r['pred']);v['same_body']+=bool(r['body']and r['result']=='exact')
        for name,stats in dest.items():
            for tag,counts in stats.items():
                assert counts['n']==stats['pf099']['n']
                print(group,name,tag,dict(counts),flush=True)
    save(D/'audit.json',dict(plan=test.sha(D/'before.json'),out=out,runs=info))
    print('graded',test.sha(D/'audit.json'))
if __name__=='__main__':launch(sys.argv[1])
