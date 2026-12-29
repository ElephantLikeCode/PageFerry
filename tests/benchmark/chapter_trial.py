"""Same engines as the PSF trials. Only the serialized pages differ."""
from chapter_stage import *
import manual_guard
import manual_trial as original
from manual_trial import *
groups=['sections']
def freeze():
    import hypo_score as h
    parent=read(src/'registration.json')
    study=read(DATA/'inputs.json');proof=read(DATA/'criteria.json')
    assert proof['parent']==sha(src/'registration.json') and sha(DATA/'criteria.json')==study['plan']
    assert proof['protocol']==sha(HERE/'chapter_stage.py')
    assert signatures()==parent['code']and tools==parent['order']and weights==parent['timeouts']
    sources=read(src/'inputs.json')['titles']
    books={}
    for d,files,x in available('sections'):
        k=d.name
        v=proof['volumes'][k]
        assert sources[k]['lock']==v['registry']==parent['books'][k]
        assert study['titles'][k]=={**sources[k],'lock':v['after']}
        assert sha(d/'lock.json')==v['after']and sha(d/'truth.json')==v['truth']==sha(src/'pairs'/k/'truth.json')
        assert x==[v['source'],v['after_pdf']]and x[0]==sha(src/'pairs'/k/'old.pdf')
        assert v['before_pdf']==sha(src/'pairs'/k/'new.pdf')
        assert v['words']==v['distinct']==v['pixels']==sources[k]['end']
        books[k]=v['after']
    assert len(books)==18 and set(books)==set(study['titles'])==set(proof['volumes'])
    copies=parent['apps']
    for file,expected in copies.items():
        assert sha(src/file)==expected
        pin(DATA/file,(src/file).read_bytes())
    h.groups=groups;h.seal()
    plan=dict(books=books,inputs=sha(DATA/'inputs.json'),parent=proof['parent'],apps=copies,code=parent['code'],
        controller={s:sha(HERE/s)for s in ['chapter_trial.py','chapter_stage.py','manual_guard.py','chapter_eval.py','manual_eval.py','manual_collate.py']},
        order=tools,timeouts=weights,cloner_child=parent['cloner_child'],selector=sha(DATA/'selector/before.json'))
    if not(DATA/'registration.json').exists():
        assert not list(DATA.glob('outputs/*/*/run.json'))and not list(DATA.glob('selector/m*.json'))
    record(DATA/'registration.json',plan)
    print('paired alternate serialization locked',len(books),sha(DATA/'registration.json'),flush=True)
def watch(t,d,g,out):
    # Stop only this fresh worker tree if the host is under real memory
    # pressure. Count it distinctly, not a product error or a mismatch.
    if os.environ.get("PF_PROCESS_LIB"):sys.path.append(os.environ["PF_PROCESS_LIB"])
    import psutil
    timeout=weights[t]+60
    args=[sys.executable,HERE/'chapter_trial.py','child',t,d.name,g]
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
original.watch=watch
original.freeze=freeze
original.groups=groups
if __name__=='__main__':original.main()
