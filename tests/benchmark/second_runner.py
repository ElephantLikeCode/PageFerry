"""Blind worker for the second set of public reading PDFs."""
import sys,os
if sys.platform=='win32':
    import ctypes
    win=ctypes.WinDLL('kernel32',use_last_error=True)
    win.SetErrorMode(win.GetErrorMode()|0x0002)
from second_stage import *
from run import environment,subprocess,cli,MAF,LAB
from copy_runner import lift
import time
from urllib.error import HTTPError
methods=['pf099','pf098','gamma','cloner','align','maforn','unique']
phases=['cover','mixed','inset']
def path(k,m):
    assert re.fullmatch(r'e[0-9]0[0-7]',k)and m in phases
    return [lib/'raw'/k/'read.pdf',lib/'controls'/k/(m+'.pdf')]
def probe(tag):
    assert tag in methods and tag.startswith('pf0')
    raw=here/('test'+tag[3:]+'.html')
    wanted=read(here/('build'+tag[3:]+'.json'))['test']
    assert signature(raw)==wanted
    one=b'window.testing={completeXref'
    data=raw.read_bytes();assert data.count(one)==1
    hook=(here/'second_hook.js').read_bytes()
    assert b'</script'not in hook.lower()
    html=lib/(tag+'.html')
    code=pin(html,data.replace(one,hook+one))
    return dict(qa=wanted,instrumented=code)
def freeze():
    ready=read(lib/'targets.json');survey=read(lib/'inspect.json')
    assert ready['code']==survey['code']==signature(here/'second_stage.py')
    assert ready['parent']==survey['parent']==signature(lib/'received.json')
    catalog=index()
    assert set(catalog)==set(survey['rows'])and set(ready['rows'])=={k for k,v in survey['rows'].items()if v['status']=='ok'}
    tasks={}
    patch=read(lib/'catalog-copy.json')
    assert signature(lib/'catalog-copy.json')=='9c37ec10f5845ec1e097e3dc5565de54275e5c35f7e8d8478c8eca8cd35f09fc'
    assert patch['code']==signature(here/'second_catalog.py')and patch['parent']==signature(lib/'targets.json')
    for k,v in ready['rows'].items():
        assert set(v)==set(phases)
        for mode,f in v.items():
            assert read(lib/'controls'/k/(mode+'.json'))==f
            if f['status']!='ok':
                f=patch['entries'][k+'-'+mode]
                assert f==read(lib/'controls'/k/(mode+'.catalog.json'))
                assert f['status']=='ok'
            assert f['inputs'][0]==catalog[k]['sha256']
            tasks[k+'-'+mode]=f['inputs']
    assert len(tasks)==75
    codes={f:signature(here/f)for f in ('second-library.md second-systems.md second_runner.py second_sample.py second_lists.py second_stage.py second_catalog.py second_match.mjs second_hook.js second_grade.py copy_grade.py copy_runner.py copy_lens.py authentic.py native_score.py native_pairs.py gamma_control.py direct_original.py run.py'.split())}
    external={'maforn':signature(MAF),'gamma_local':signature(Path('tests/gamma_local.py')),'gamma_review':signature(Path('tests/gamma_review.py'))}
    info=dict(rebuilt=signature(lib/"catalog-copy.json"),methods=methods,apps={k:probe(k)for k in methods if k.startswith('pf0')},tasks=tasks,external=external,source=codes,stages=phases,cloner='1.26.7',
         targets=signature(lib/'targets.json'),cohort=signature(lib/'inspect.json'),order=signature(lib/'selected.json'))
    file=lib/'register.json'
    if not file.exists():assert not list(lib.glob('out/*/*/run.json'))
    pin(file,info)
    print('registered reader collection',len(tasks),len(methods),signature(file),flush=True)
    return info
def patched(files,out,align):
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
    args=[sys.executable,'-c',check,'transfer',*files,'--auto-match',*(['--align','content_aware']if align else []),
         '--categories','annotations','-o',dest,'--merge','annotations=replace']
    with (out/'run.log').open('wb')as log:
        p=subprocess.run(args,stdout=log,stderr=subprocess.STDOUT,cwd=out,env=env,timeout=360)
    assert b'verified-child PyMuPDF 1.26.7'in (out/'run.log').read_bytes()
    if p.returncode or not dest.exists():raise RuntimeError('cli exit '+str(p.returncode))
    return dict(exit=0,child='1.26.7')

def pageferry(method,files,out,apps):
    html=lib/(method+'.html')
    assert signature(html)==apps[method]['instrumented']
    with (out/'run.log').open('wb')as log:
        p=subprocess.run(['node',here/'second_match.mjs',html,*files,out],stdout=log,stderr=subprocess.STDOUT,timeout=330,check=True)
    stages=read(out/'decisions.json')
    z=stages['cases']
    assert all(bool(z[k]['items'])and not z[k]['error']or not (out/(k+'.pdf')).exists()for k in z)
    return dict(ok=True,n=stages['n'],cases=z)
def execute(entry,method,inputs,apps,ctx):
    k,m=entry.split('-');files=path(k,m)
    assert all(f.is_file()and f.resolve()==f and f.resolve().is_relative_to(lib)and not f.is_symlink()for f in files)
    assert [signature(x)for x in files]==inputs
    folder=lib/'out'/method/entry
    proof=folder/'run.json'
    if proof.exists():
        record=read(proof)
        assert record['inputs']==inputs and record['method']==method
        if record.get('pause'):print('has pause',flush=True);sys.exit(8)
        return ctx
    guard=3900 if method.startswith('pf0')else 3700 if method in ('gamma','cloner','align')else 3350
    subprocess.run([sys.executable,here/'ramcheck.py',str(guard),'27300'],check=True,stdout=subprocess.DEVNULL)
    folder.mkdir(parents=True,exist_ok=True)
    assert not list(folder.iterdir())and folder.resolve()==folder
    start=time.monotonic()
    try:
        if method.startswith('pf0'):details=pageferry(method,files,folder,apps)
        elif method=='gamma':
            import gamma_local
            from gamma_control import RecordedClient
            from gamma_review import solve
            assert gamma_local.SERVER=='http://127.0.0.1:19041'
            # Each attempt owns a new private local page. No test account.
            if ctx is None:ctx=RecordedClient()
            try:
                _,rows,flags=solve(*files,'native',folder,ctx)
                details=dict(ok=True,n=len(rows),flags=dict(Counter(flags.values())))
            except Exception as error:
                if (folder/'raw.pdf').is_file() and not isinstance(error,HTTPError):
                    details=dict(ok=True,cases={'suggested':dict(error=True)},later=type(error).__name__)
                    ctx=None
                else:raise
        elif method in ('cloner','align'):details=dict(ok=True,**patched(files,folder,method=='cloner'))
        elif method=='maforn':cli('maforn',files,folder);details=dict(ok=True)
        elif method=='unique':lift(files,folder,None);details=dict(ok=True)
        else:raise ValueError(method)
    except HTTPError as error:
        details=dict(ok=False,error='http'+str(error.code));ctx=None
        if error.code in (403,429):details['pause']=error.headers.get('Retry-After')or'unspecified'
    except Exception as error:
        details=dict(ok=False,error=type(error).__name__)
        ctx=None
    assert [signature(x)for x in files]==inputs
    duration=round(time.monotonic()-start,2)
    receipt=dict(method=method,key=entry,inputs=inputs,duration=duration,files={z.name:signature(z)for z in folder.glob('*.pdf')},**details)
    pin(proof,receipt)
    print(entry,method,details.get('error','ok'),details.get('later',''),duration,len(receipt['files']),flush=True)
    if 'pause'in receipt:sys.exit(8)
    gc.collect();fitz.TOOLS.store_shrink(85)
    return ctx
def main(selected):
    conf=freeze()
    if selected=='register':return
    chosen=selected.split(',')
    assert set(chosen)<=set(methods)
    for method in chosen:
        ctx=None
        for key,x in sorted(conf['tasks'].items(),key=lambda pair:(phases.index(pair[0].split('-')[1]),pair[0])):
            ctx=execute(key,method,x,conf['apps'],ctx)
if __name__=='__main__':main(sys.argv[1])
