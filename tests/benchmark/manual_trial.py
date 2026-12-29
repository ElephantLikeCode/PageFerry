"""PageFerry. Blind PSF archive study. No target lookup until grade.py.
Keep transfer failures, unplaced inputs and uncertain labels apart.
"""
import importlib.util,gc,shutil
from run import *
from manual_fetch import root,lab,pin,record
assert DATA==root and HERE==lab and DATA.parent==Path(os.environ['PF_FIRST']).resolve()
groups=['letter','revised','sections']
tools=['pf096','gamma','zotero','margin11','margin','hypothesis','cloner']
weights=dict(pf096=330,zotero=360,margin11=360,margin=340,hypothesis=360,cloner=360)
def signatures():
    files='manual-plan.md manual_fetch.py manual_stage.py manual_stage2.py manual_trial.py manual_hypo.mjs run.py grade.py match.mjs proposals.mjs zotero_engine.mjs zotero_engine.py hypo_source.py hypo_score.py hypo_adapter.js hypo_trial.mjs ramcheck.py'.split()
    scripts={k:sha(HERE/k)for k in files}
    for n in ['gamma_review','gamma_local','margin_source','shuffle']:
        scripts[n+'.py']=sha(Path(importlib.util.find_spec(n).origin))
    return scripts
def freeze():
    import hypo_score as h
    study=read(DATA/'inputs.json');table=read(DATA/'criteria.json')
    assert study['plan']==sha(DATA/'criteria.json')
    for f,v in table['sources'].items():assert v==sha(HERE/f)
    copies={}
    for d0 in groups:
        for d,files,x in available(d0):
            a=read(d/'lock.json')
            assert a['group']=='edition'and a['personal']is False and sha(d/'truth.json')==a['gold']
            assert study['titles'][d.name]['series']==d0
            copies[d.name]=sha(d/'lock.json')
    assert copies and copies=={k:z['lock']for k,z in study['titles'].items()if z['n']}
    assert len(study['titles'])==74
    src=dict()
    for file,expected in [('release-test.html','54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2'),
         ('test96.html','0b03b2392d32ecdff909164f8f5adbec746f1b499d6afb40107527ee5f7186e1')]:
        assert sha(HERE/file)==expected
        pin(DATA/file,(HERE/file).read_bytes());src[file]=expected
    h.groups=groups;h.seal()
    panel=dict(separator=sha(root/'page_separator.json'),books=copies,inputs=sha(DATA/'inputs.json'),code=signatures(),apps=src,order=tools,
       timeouts=weights,cloner_child='1.26.7',selector=sha(DATA/'selector/before.json'))
    if not(DATA/'registration.json').exists():
        assert not list(DATA.glob('outputs/*/*/run.json'))and not list(DATA.glob('selector/m*.json'))
    record(DATA/'registration.json',panel)
    print('public books locked',len(copies),len(tools),sha(DATA/'registration.json'),flush=True)
def onenode(t,files,x,out):
    import zotero_engine as z
    data=z.position_data(files[0],x,False)
    assert len(data['annotations'])==read(files[0].parent/'lock.json')['n']
    paths=[out/'positions.json'if t==label else '-'for label in ('zotero','margin11')]
    args=['node','--experimental-strip-types',HERE/'zotero_engine.mjs',LAB/'src',*files,*paths]
    p=subprocess.run(args,input=json.dumps(data,separators=(',',':')).encode(),capture_output=True,timeout=weights[t])
    (out/'run.log').write_bytes(p.stderr+p.stdout)
    if p.returncode:raise RuntimeError('node exit '+str(p.returncode))
    assert Counter(u['key']for u in read(out/'positions.json'))==Counter(u['key']for u in data['annotations'])
    return dict(exit=0)
def patched(files,out):
    deps=Path(os.environ['PF_CLONER_FIX']).resolve()
    assert deps.is_dir()
    env=environment();env['PYTHONPATH']=str(deps)+os.pathsep+env['PYTHONPATH']
    # This child only. Verify both the loaded module path and version before importing the CLI.
    check="""import os,sys,fitz,pymupdf
from pathlib import Path
assert fitz.VersionBind==pymupdf.VersionBind=='1.26.7'
assert Path(os.environ['PF_CLONER_FIX']).resolve()in Path(pymupdf.__file__).resolve().parents
print('verified-child PyMuPDF '+fitz.VersionBind,flush=True)
from pdf_cloner.cli import main
main()
"""
    with fitz.open(files[1])as doc:assert not any(list(p.annots())for p in doc)
    dest=out/'raw.pdf'
    args=[sys.executable,'-c',check,'transfer',*files,'--auto-match','--align','content_aware',
         '--categories','annotations','-o',dest,'--merge','annotations=replace']
    with (out/'run.log').open('wb')as log:
        p=subprocess.run(args,stdout=log,stderr=subprocess.STDOUT,cwd=out,env=env,timeout=weights['cloner'])
    assert b'verified-child PyMuPDF 1.26.7'in (out/'run.log').read_bytes()
    if p.returncode or not dest.exists():raise RuntimeError('cli exit '+str(p.returncode))
    return dict(exit=0,child='1.26.7')
def work(d,t,files,x,out,g):
    if t=='pf096':
        os.environ['PF_TEST']=str(DATA/'test96.html')
        return runpf(t,files,x,out)
    if t in ['zotero','margin11']:return onenode(t,files,x,out)
    if t=='margin':return runmargin(files,x,out)
    if t=='hypothesis':
        env={**os.environ,'PF_TEST':str(DATA/'release-test.html'),'PF_CHAPTER':d.name}
        p=subprocess.run(['node',HERE/'manual_hypo.mjs',g],env=env,capture_output=True,timeout=weights[t])
        (out/'run.log').write_bytes(p.stderr+p.stdout)
        if p.returncode:raise RuntimeError('selector exit '+str(p.returncode))
        src=DATA/'selector'/(d.name+'.json')
        assert read(src)['inputs']==x
        pin(out/'positions.json',src.read_bytes())
        return dict(exit=0)
    if t=='cloner':return patched(files,out)
    raise ValueError(t)
def worker(t,k,g):
    assert t in weights and g in groups
    [(d,files,x)]=list(available(g,k))
    assert k==d.name and sha(d/'lock.json')==read(DATA/'registration.json')['books'][k]
    out=DATA/'outputs'/t/k
    assert not(out/'run.json').exists()
    try:result=dict(ok=True,**work(d,t,files,x,out,g))
    except Exception as exc:result=dict(ok=False,error=type(exc).__name__,detail=str(exc)[:180])
    record(out/'attempt.json',result)
def watch(t,d,g,out):
    # Stop only this fresh worker tree if the host is under real memory
    # pressure. Count it distinctly, not a product error or a mismatch.
    import psutil
    timeout=weights[t]+60
    args=[sys.executable,HERE/'manual_trial.py','child',t,d.name,g]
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
api=None
def local_gamma(files,k,out):
    global api
    import gamma_local
    from gamma_review import Client,solve
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    try:
        if api is None:api=Client()
        _,rows,initial=solve(*files,k,out,api)
        save(out/'flags.json',[{'note':b['content'].strip(),'status':initial[b['id']]}for b in rows])
        return dict(ok=True)
    except Exception as e:
        fail=dict(ok=False,error=type(e).__name__,detail=str(e)[:140])
        if isinstance(e,HTTPError)and e.code in (403,429):fail['pause']=e.headers.get('Retry-After')or 'unspecified'
        return fail
def measure(t,size):
    assert t in tools and size in ['short','middle','giant']
    panel=read(DATA/'registration.json')
    table=read(DATA/'inputs.json')['titles']
    for g in groups:
        for d,files,x in available(g):
            k=d.name;z=table[k]
            if ('giant'if z['longest']else'middle'if max(z['start'],z['end'])>140 else'short')!=size:continue
            assert sha(d/'lock.json')==panel['books'][k]
            out=DATA/'outputs'/t/k;out.mkdir(parents=True,exist_ok=True)
            receipt=out/'run.json'
            if receipt.exists():
                assert read(receipt)['input_sha256']==x
                continue
            assert not list(out.glob('*.pdf')) and not(out/'attempt.json').exists()
            amount=4700 if size=='giant'else 4050 if size=='middle'else 3700
            subprocess.run([sys.executable,HERE/'ramcheck.py',str(amount),'11000'],check=True,stdout=subprocess.DEVNULL)
            start=time.monotonic()
            status=local_gamma(files,k,out)if t=='gamma'else watch(t,d,g,out)
            sec=round(time.monotonic()-start,2)
            assert x==[sha(f)for f in files]
            files_={v.name:sha(v)for v in out.iterdir()if v.is_file()and v.suffix in ('.pdf','.json')}
            if status['ok']and t=='pf096':assert status['qa']==panel['apps']['test96.html']
            if status['ok']and t=='cloner':assert status['child']==panel['cloner_child']
            record(receipt,dict(tool=t,key=k,input_sha256=x,sec=sec,out=files_,**status))
            print(k,t,sec,status.get('error','ok'),flush=True)
            gc.collect();fitz.TOOLS.store_shrink(96)
            if 'pause'in status:print('local limit',status['pause'],flush=True);sys.exit(4)
def main():
    if sys.argv[1]=='child':worker(*sys.argv[2:]);return
    freeze()
    if sys.argv[1]=='lock':return
    for phase in sys.argv[1].split(','):
        for t in sys.argv[2].split(','):measure(t,phase)
if __name__=='__main__':main()
