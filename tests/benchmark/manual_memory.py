"""Recheck only cases interrupted by the benchmark's external memory guard.
Keep all registered results. Apply no selection based on positions, scores,
runtime or application. The separate check covers all and only LabMemory.
Run this check sequentially after regular workers have returned.
"""
from pathlib import Path
import os,sys
if Path(os.environ['PF_LAB']).name=='python-chapters':
    import chapter_trial
else:import manual_guard
import manual_trial as runner, manual_eval as grader, manual_collate as publisher
from manual_trial import *
from manual_fetch import digest
import csv,io
from collections import defaultdict
dest=DATA/'guarded'
assert DATA.name in ('python-chapters','python-manuals')
def lock():
    freeze()
    cases={}
    for g in groups:
        for d,files,x in available(g):
            for t in tools:
                o=DATA/'outputs'/t/d.name/'run.json'
                rec=read(o)
                assert rec['input_sha256']==x and rec['tool']==t
                if rec.get('error')!='LabMemory':continue
                assert not rec['ok']and t!='gamma'
                cases[t+'/'+d.name]=dict(receipt=sha(o),group=g)
    pin(dest/'registration.json',(DATA/'registration.json').read_bytes())
    plan=dict(method='LabMemory',parent=sha(DATA/'registration.json'),initial=cases,
           adapter=sha(Path(__file__)),grader=sha(HERE/'manual_eval.py'))
    record(dest/'plan.json',plan)
    return cases
def worker(t,k,g):
    assert t in weights and g in groups
    [(d,files,x)]=list(available(g,k))
    assert sha(d/'lock.json')==read(DATA/'registration.json')['books'][k]
    parent=read(DATA/'outputs'/t/d.name/'run.json')
    assert parent['error']=='LabMemory'and parent['input_sha256']==x
    out=dest/'outputs'/t/k
    assert not(out/'run.json').exists()
    try:result=dict(ok=True,**runner.work(d,t,files,x,out,g))
    except Exception as exc:result=dict(ok=False,error=type(exc).__name__,detail=str(exc)[:180])
    record(out/'attempt.json',result)
def watch(t,d,g,out):
    # Stop only this fresh worker tree if the host is under real memory
    # pressure. Count it distinctly, not a product error or a mismatch.
    if os.environ.get("PF_PROCESS_LIB"):sys.path.append(os.environ["PF_PROCESS_LIB"])
    import psutil
    timeout=weights[t]+60
    args=[sys.executable,HERE/'manual_memory.py','child',t,d.name,g]
    with (out/'worker.log').open('wb')as log:
        job=subprocess.Popen(args,stdout=log,stderr=subprocess.STDOUT)
        root_proc=psutil.Process(job.pid)
        started=time.monotonic()
        why=''
        while job.poll()is None:
            try:procs=root_proc.children(recursive=True)+[root_proc]
            except psutil.Error:break
            used=0
            for p in procs:
                try:used+=p.memory_info().rss
                except psutil.Error:pass
            free=psutil.virtual_memory().available
            if time.monotonic()-started>timeout:why='LabDeadline'
            elif (free<1100*2**20 and used>630*2**20)or used>4700*2**20:why='LabMemory'
            if why:
                for p in reversed(procs):
                    try:p.terminate()
                    except psutil.Error:pass
                break
            time.sleep(.36)
        ret=job.wait(timeout=30)
    if why or ret or not(out/'attempt.json').exists():return dict(ok=False,error=why or 'WorkerExit',exit=ret)
    return read(out/'attempt.json')
def main():
    cases=lock()
    assert '--experimental-strip-types'in os.environ.get('NODE_OPTIONS','')
    checks=defaultdict(dict)
    grid=io.StringIO()
    w=csv.writer(grid,lineterminator='\n')
    w.writerow(['pair','number','method','status','near','same_letters','same_contents'])
    count=0
    (dest/'scores').mkdir(exist_ok=True)
    for i,info in sorted(cases.items()):
        t,k=i.split('/')
        [(d,files,x)]=list(available(info['group'],k))
        out=dest/'outputs'/t/k
        out.mkdir(exist_ok=True,parents=True)
        receipt=out/'run.json'
        if not receipt.exists():
            subprocess.run([sys.executable,HERE/'ramcheck.py','4700'if k.startswith('m23')else'4070','20000'],check=True,stdout=subprocess.DEVNULL)
            assert not list(out.iterdir())
            start=time.monotonic()
            status=watch(t,d,info['group'],out)
            files_={v.name:sha(v)for v in out.iterdir()if v.is_file()and v.suffix in ('.pdf','.json')}
            assert [sha(f)for f in files]==x
            record(receipt,dict(tool=t,key=k,sec=round(time.monotonic()-start,2),out=files_,input_sha256=x,**status))
        grader.DATA=publisher.DATA=grader.judge.DATA=dest
        if t=='pf096':pin(dest/'test96.html',(DATA/'test96.html').read_bytes())
        sig=grader.check(d,t)
        with fitz.open(files[1])as b:z=grader.positions(d,files,t,b,{})
        z.update(registration=sha(DATA/'registration.json'),receipt=sig,grader=sha(HERE/'manual_eval.py'))
        record(dest/'scores'/(k+'-'+t+'.json'),z)
        truth=read(d/'truth.json')
        cells=publisher.runs(d,truth,[t],checks)
        for n,key in enumerate(truth):
            for name in publisher.methods(t):
                w.writerow([k,n+1,name]+cells[key][name])
                count+=1
        fitz.TOOLS.store_shrink(92);gc.collect()
        print(i,count,read(receipt)['ok'],read(receipt).get('error',''),flush=True)
    body=grid.getvalue().encode()
    pin(dest/'results.csv',body)
    record(dest/'book.json',dict(plan=sha(dest/'plan.json'),scores=checks,n=count,matrix=digest(body)))
if __name__=='__main__':
    if sys.argv[1]=='child':worker(*sys.argv[2:])
    elif sys.argv[1]=='fix':main()
    else:raise ValueError('mode')
