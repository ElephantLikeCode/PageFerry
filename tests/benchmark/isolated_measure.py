"""Recover and independently re-read published PDF outputs. A process
owns one PDF pair. This is a supervisor for the original grader, not a
new set of matching rules. Never replace an export or an existing grade.
Run as 'python isolated_measure.py library' or '... supplement-sheets'.
"""
from pathlib import Path
import json,os,sys,subprocess,hashlib,faulthandler
if os.name=='nt':
    import ctypes
    # Only suppress native fault dialogs for this process and its own
    # children. Keep exception output and every process exit code.
    kernel=ctypes.windll.kernel32
    kernel.SetErrorMode(kernel.GetErrorMode()|0x0002)
faulthandler.enable()
self=Path(__file__).resolve()
root=self.parent
study=sys.argv[1]
assert study in ('library','supplement-sheets')
base=root/study
temp=base/'recovery'
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def read(f):return json.loads(f.read_bytes())
def pin(f,value):
    assert f.resolve().is_relative_to(temp.resolve())and not f.is_symlink()
    f.parent.mkdir(exist_ok=True,parents=True)
    b=(json.dumps(value,sort_keys=True,separators=(',',':'))+'\n').encode()
    if not f.exists():
        with f.open('xb') as stream:stream.write(b)
    assert f.read_bytes()==b
def bind():
    if study=='supplement-sheets':import shape_runner
    import second_grade as g
    assert g.lib==base and g.fitz.VersionBind=='1.26.5'
    return g
def one(case):
    g=bind()
    conf=read(base/'register.json')
    assert case in conf['tasks']and g.methods==conf['methods']
    g.freeze=lambda:{**conf,'tasks':{case:conf['tasks'][case]}}
    keep=g.pin
    source=base/'scores'/(case+'.json')
    prior=sha(source)if source.is_file()else None
    # For a prior score, compare an independently generated row
    # written to a new folder. Do not replace any existing records.
    out,temp_score=base/'public.json',temp/'independent'/(case+'.json')
    assert all((base/'out'/t/case/'run.json').is_file()for t in conf['methods'])
    def partial(path,value):
        if path==out:
            assert set(value['rows'])=={case} and value['rows'][case]==read(source)
            return sha(source)
        assert path==source and prior is None
        return keep(path,value)
    g.pin=partial
    if prior is None:g.grade(False)
    else:
        # Reuse the same functions with file and tool order intact. The
        # input base of the original runner is unchanged.
        k,phase=case.split('-');q=g.targets()[k][phase]
        files=g.path(k,phase)
        assert [sha(f)for f in files]==conf['tasks'][case]==q['inputs']
        with g.fitz.open(files[0])as a,g.fitz.open(files[1])as b:
            truth=g.prepare(a,b,q,phase)
            obs={}
            for t in g.methods:obs.update(g.score_pair(truth,case,q,phase,t))
            data=dict(id=case,results=obs,original=truth.stat['all'],n=q['n'],keep=q['keep'],drop=q['drop'],double=q['double'],
                      visible=g.group(x for x in truth.before if x['xref']in truth.visual),inputs=q['inputs'])
        pin(temp_score,data)
        assert prior==sha(source)==sha(temp_score) and data==read(source)
    print('OK',case,sha(source),flush=True)
def run():
    g=bind();conf=g.freeze()
    assert conf==read(base/'register.json')
    tasks=sorted(conf['tasks'])
    for d in tasks:
        for t in g.methods:
            assert (base/'out'/t/d/'run.json').is_file()
    top=temp/'before.json'
    record=dict(grader=sha(root/'second_grade.py'),script=sha(self),version=g.fitz.VersionBind,
       registered=sha(base/'register.json'),prior={k:sha(f)for k in tasks if(f:=base/'scores'/(k+'.json')).is_file()})
    if not top.exists():pin(top,record)
    info=read(top)
    assert info=={**record,'prior':info['prior']} and all(record['prior'][k]==h for k,h in info['prior'].items())
    print('initial',len(info['prior']),'of',len(tasks),'graded',flush=True)
    stages={}
    for case in tasks:
        f=base/'scores'/(case+'.json')
        record=temp/'complete'/(case+'.json')
        if not record.exists():
            subprocess.run([sys.executable,root/'ramcheck.py','3350','23500'],check=True,stdout=subprocess.DEVNULL)
            for _ in range(2):
                count=len(list(temp.glob(case+'-*.log')))
                if count>=2:raise RuntimeError('two interrupted measurements of '+case)
                log=temp/(case+'-'+str(count)+'.log')
                with log.open('xb')as stream:
                    proc=subprocess.run([sys.executable,'-X','faulthandler',self,study,case],stdout=stream,stderr=subprocess.STDOUT)
                code=proc.returncode & 0xffffffff
                pin(log.with_suffix('.json'),dict(code=code,log=sha(log)))
                if not code:
                    assert ('OK '+case+' '+sha(f))in log.read_text(encoding='utf8')
                    pin(record,dict(log=sha(log),score=sha(f),repeat=count))
                    break
                print(case,'interrupt',code,flush=True)
                if code!=3221225477:raise RuntimeError('read output '+case)
            if not record.exists():raise RuntimeError('repeated error '+case)
        proof=read(record)
        assert proof['score']==sha(f)
        if case in info['prior']:assert sha(temp/'independent'/(case+'.json'))==info['prior'][case]==sha(f)
        stages[case]=proof
        print(len(stages),case,'verified',proof['repeat'],flush=True)
    g.grade(False)
    final=base/'public.json'
    assert set(read(final)['rows'])==set(stages)
    pin(temp/'finish.json',dict(before=sha(top),public=sha(final),checks=stages))
if __name__=='__main__':
    if len(sys.argv)>2:one(sys.argv[2])
    else:run()
