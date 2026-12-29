"""Registered, loopback-only or offline comparisons. No grader data sent to tools."""
from zotero_input import *
import second_runner,run
import time,collections,urllib.error
families={'reader':['reader'],'edition':['standard','zotero'],'gamma':['gamma'],'align':['align'],'cloner':['cloner'],'maforn':['maforn'],'unique':['unique']}
replicate=os.environ['PF_PRINT_ARM']=='paired'
assert replicate or os.environ['PF_PRINT_ARM']=='fresh'
panels=stage.parent if replicate else base/'print-holdout'
root=base/'print-paired'if replicate else panels
stage=panels/'inputs'
families={'print':['standard','zotero']} if replicate else {**families,'print':['standard','zotero']}
def release():
    active=panels/'inputs.json'
    assert checksummed(active)==('b4966bf744adeb849e1d0f2e5e1e7a0b99c42eb0b72dd517830b6ee15bf53c5d' if replicate else '048cde7995962acf02e4c88582e09c8bc1aafa3aeaac6ec3e2644e8b83d8e4b4')
    apps={d+'/'+k:checksummed(Path(d)/('PageFerry-'+k+'.html')) for d in ('qa','dist')for k in ('Reader','Zotero','Print')}
    assert apps['qa/Print']=='83947b0767be7572ae82da0e708eda3a0ffabea1c524f86624e7ee207b63a608'
    assert apps['dist/Print']=='008461ee1006bcbb0892c2763b25f9eec36057f3b4f32d2945f1351d8793441c'
    assert apps['qa/Zotero']=='71106cf3d52533f37627a694f00b0ded4b71c32b17c14c28640edcb0e9eb3b1e'
    assert apps['dist/Zotero']=='fe428949a5d0403dfdc02eac40daa76a1b8ba4ff4cb6735df2d467c34f46e327'
    assert apps['qa/Reader']=='5224735b39a334a189f4f94cff303ccf4ca5dd30199781e8c40db6ecfd56b19c'
    sources='print_compare.py print_score.py print-study-reader.md print_demo.mjs print_input.py print_generate.py zotero_samples.py zotero_generate.py zotero_input.py zotero_io.mjs zotero_module.py zotero_compare.mjs zotero_reader.mjs zotero_survey.py zotero-study.md second_runner.py run.py copy_runner.py gamma_control.py'.split()
    files={n:checksummed(base/n)for n in sources}
    for n in ('gamma_local.py','gamma_review.py'):files[n]=checksummed(Path('tests')/n)
    libs={n:checksummed(base/'zotero-module'/n)for n in ('src/pdf/index.js','src/pdf/annotations/read.js','src/pdf/annotations/write.js','src/pdf/pdfassembler.js','scripts/pdfjs-setup.js','scripts/pdfjs-resolve.js','pdf.js/package.json','structured-document-text/package.json')}
    meta=dict(modules=libs,tools=files,inputs=checksummed(active),apps=apps,families=families,primary='inset',threshold=2.5)
    path=root/'study.json'
    if not path.exists():assert not list(root.glob('out/*/*/run.json'))
    return meta,pin(path,meta),load(active)['arms']
def batch(method):
    assert method in families
    plan,lock,jobs=release()
    print('sealed',method,lock,flush=True)
    ctx=None
    for key,r in sorted(jobs.items()):
        a,b=files=[stage/r[name]for name in ('source','target')]
        assert all(p.is_file()and p.resolve()==p and p.parent.resolve()==stage and not p.is_symlink()for p in files)
        assert [checksummed(p)for p in files]==r['inputs']
        folder=root/'out'/method/key
        note=folder/'run.json'
        if note.exists():
            last=load(note)
            assert last['study']==lock and last['inputs']==r['inputs']and last['mode']==method
            continue
        subprocess.run([sys.executable,base/'ramcheck.py','3890'if method in ('reader','edition','print')else'3520','26800'],check=True,stdout=subprocess.DEVNULL)
        folder.mkdir(exist_ok=True,parents=True);assert folder.resolve()==folder and not list(folder.iterdir())
        raw=folder/'raw.pdf'
        results=dict(mode=method,study=lock,inputs=r['inputs'],success=False,output={})
        start=time.monotonic()
        try:
            if method in ('reader','edition','print'):
                file='print_demo.mjs' if method=='print'else 'zotero_compare.mjs'if method=='edition'else 'zotero_reader.mjs'
                with (folder/'run.log').open('xb')as log:
                    subprocess.run(['node',base/file,a,b,folder],stdout=log,stderr=subprocess.STDOUT,check=True,timeout=450)
                v=load(folder/'browser.json')
                assert v['inputs']==r['inputs'] and v['app']==plan['apps']['qa/'+('Print' if method=='print'else 'Reader' if method=='reader'else 'Zotero')]
                results['browser']=v
                for m,h in v['output'].items():
                    assert m in families[method]and checksummed(folder/(m+'.pdf'))==h
                results['output']=v['output']
            elif method=='gamma':
                import gamma_local
                from gamma_control import RecordedClient
                assert gamma_local.SERVER=='http://127.0.0.1:19041'
                if ctx is None:ctx=RecordedClient()
                gamma_local.dest=folder
                ctx.replace('raw',a,b)
                results['gamma']=dict(blocks=len(ctx.tree()))
            elif method=='unique':second_runner.lift(files,folder,None)
            elif method in ('align','cloner'):
                results.update(second_runner.patched(files,folder,method=='cloner'))
            elif method=='maforn':run.cli('maforn',files,folder)
            else:raise ValueError('method')
            if raw.exists():results['output'][method]=checksummed(raw)
            results['success']=True
        except urllib.error.HTTPError as exc:
            if exc.code==429:
                print('stop 429',exc.headers.get('Retry-After'),flush=True)
                assert not list(folder.glob('*.pdf'))
                raise
            results['failure']='http'+str(exc.code)
        except Exception as exc:
            results['failure']=type(exc).__name__
            with(folder/'error.txt').open('x',encoding='utf8')as f:print(str(exc)[:480],file=f)
        results['seconds']=round(time.monotonic()-start,2)
        pin(note,results)
        print(method,key,results.get('failure','ok'),list(results['output']),results['seconds'],flush=True)
if __name__=='__main__':
    for mode in sys.argv[1:]:
        if mode=='lock':print(release()[1],flush=True)
        else:batch(mode)
