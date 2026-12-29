"""Controlled reprints. Lock manifests before running any engines. No network
client except the explicit Gamma method, which only talks to loopback.
Leave PDF inputs in the private lab, keep signatures and counts in reports.
"""
from pathlib import Path
import sys,subprocess,hashlib,json,time,os,re,math
import urllib.error
from collections import Counter
from zotero_input import pin,load,checksummed,command
import print_generate,plate_pattern2 as charts
import second_runner,run,fitz
base=Path(__file__).resolve().parent
work=base/'plate-packets'
models={'plain':'test.html','print':'PageFerry-Print.html','plate':'PageFerry-Plate.html'}
systems=[*models,'align','cloner','unique','maforn','gamma']
scenes='clean mixed cover added reencode double aside variant alternate unrelated blank cut overlay'.split()
families=['gray','rgb','lossless']
starts=[7201,9909,1658]
def plan():
    apps={name:checksummed(Path('qa')/file) for name,file in models.items()}
    assert apps==dict(plain='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc',
        print='83947b0767be7572ae82da0e708eda3a0ffabea1c524f86624e7ee207b63a608',plate='a49a47da96e4f5b0c026698aee78bc9c0415539e9cdf67039d86aca994d92dae')
    assert checksummed(Path('dist/PageFerry-Plate.html'))=='047e5595d71aa1de931c3d4c1677aa97b4d6fe658c530048a31cfc76ac49d38c'
    files=('plate_packets.py plate_review.py plate-plan.md plate_pattern2.py plate_browser.mjs plate_demo.mjs '
        'print_generate.py print_demo.mjs print_score.py print_compare.py zotero_input.py zotero_io.mjs '
        'second_runner.py copy_runner.py run.py gamma_control.py ramcheck.py').split()
    sources={f:checksummed(base/f)for f in files}
    sources.update({n:checksummed(Path(n))for n in ['tests/gamma_local.py','tests/gamma_review.py',
        'web/plate.js','tools/plate.mjs','bridge/plate/moon.pkg','bridge/plate/plate.mbt']})
    items={}
    for i,scene in enumerate(scenes):
        for j,family in enumerate(families):
            seed=827710+i*233+j*16371
            items['ch-%02d-%d'%(i,j)]=dict(seed=seed,scene=scene,material=family)
    for j,seed in enumerate(starts):
        items['log-%02d'%j]=dict(seed=seed,scene='inset',material='notes')
    data=dict(systems=systems,apps=apps,scripts=sources,jobs=items,
        primary='clean',geometry=.1,relaxed=2.5,perPage=4,version=fitz.VersionBind)
    return data,pin(work/'design.json',data)
def inputs(code):
    folder=work/'inputs'/code
    return [folder/'old.pdf',folder/('inset.pdf' if code.startswith('log-')else'target.pdf')]
def prepare():
    book,fp=plan()
    out={}
    for code,conf in book['jobs'].items():
        a,b=inputs(code);folder=a.parent
        if conf['material']=='notes':
            if not a.is_file():print_generate.create(folder,conf['seed'],12)
            reg=folder/'old-import.json'
            assert len(load(reg)['items'])==len(load(reg)['raw'])==96
            note=dict(reader=checksummed(reg),n=96)
        else:
            seq=charts.make(folder,conf['seed'],conf['material'],conf['scene'],6)
            note=dict(slots=seq,n=24)
        with fitz.open(a)as old,fitz.open(b)as new:
            assert not any(p.first_annot for p in new)
            assert sum(len(list(p.annots()))for p in old)==note['n']
        note['inputs']=[checksummed(a),checksummed(b)]
        out[code]=note
    assert len({d['inputs'][0]for d in out.values()})==42
    manifest=pin(work/'roster.json',dict(jobs=out,design=fp))
    print(len(out),'fresh pairs',fp,manifest,flush=True)
def info():
    design,stamp=plan()
    f=work/'roster.json';manifest=load(f)
    assert stamp==manifest['design'] and set(design['jobs'])==set(manifest['jobs'])
    return design,manifest['jobs'],checksummed(f)
def actual_files(key,note):
    pair=inputs(key)
    assert all(t.resolve()==t and not t.is_symlink() and work in t.parents for t in pair)
    assert [checksummed(t)for t in pair]==note['inputs']
    return pair
def batch(method,section):
    assert method in systems and section in ('notes','charts','all')
    spec,jobs,digest=info()
    ctx=None
    for k in sorted(jobs,key=lambda k:(not k.startswith('log-'),k)):
        special=spec['jobs'][k]['material']=='notes'
        if section!='all'and special!=(section=='notes'):continue
        meta=jobs[k]
        pair=actual_files(k,meta)
        path=work/'exports'/method/k
        receipt=path/'run.json'
        if receipt.is_file():
            row=load(receipt)
            assert row['inputs']==meta['inputs']and row['roster']==digest and row['method']==method
            assert all(checksummed(path/(t+'.pdf'))==h for t,h in row['output'].items())
            continue
        subprocess.run([sys.executable,base/'ramcheck.py','4030'if method in models else '3680','34000'],check=True,stdout=subprocess.DEVNULL)
        path.mkdir(parents=True,exist_ok=True)
        assert path.resolve()==path and not list(path.iterdir())
        out=path/'raw.pdf'
        row=dict(method=method,roster=digest,inputs=meta['inputs'],output={},ok=False)
        clock=time.monotonic()
        try:
            if method in models:
                ext=special and method!='plain'
                script=base/('plate_demo.mjs'if method=='plate'else'print_demo.mjs')
                args=['node',script,*pair,path]if ext else ['node',base/'plate_browser.mjs',Path('qa')/models[method],*pair,path]
                with (path/'run.log').open('xb')as log:
                    subprocess.run(args,stdout=log,stderr=subprocess.STDOUT,timeout=420,check=True)
                q=load(path/'browser.json')
                assert q['app']==spec['apps'][method]and q['inputs']==meta['inputs']
                row['hash']=checksummed(path/'browser.json')
                if ext:
                    row['output']=q['output']
                    assert all(checksummed(path/(name+'.pdf'))==h for name,h in q['output'].items())
                    if q.get('zoteroFailure')or q.get('standardFailure'):raise ValueError('writer')
                elif out.is_file():assert checksummed(out)==q['exported']
            elif method=='gamma':
                import gamma_local
                from gamma_control import RecordedClient
                assert gamma_local.SERVER=='http://127.0.0.1:19041'
                if ctx is None:ctx=RecordedClient()
                gamma_local.dest=path
                ctx.replace('raw',*pair)
                row['blocks']=len(ctx.tree())
            elif method=='unique':second_runner.lift(pair,path,None)
            elif method in ('cloner','align'):row.update(second_runner.patched(pair,path,method=='cloner'))
            elif method=='maforn':run.cli('maforn',pair,path)
            if out.is_file():row['output']['raw']=checksummed(out)
            row['ok']=True
        except urllib.error.HTTPError as exc:
            if exc.code==429:
                print('pause',k,exc.headers.get('Retry-After'),flush=True)
                assert not list(path.glob('*.pdf'))
                raise
            row['failure']='http'+str(exc.code)
        except Exception as exc:
            row['failure']=type(exc).__name__
            with(path/'error.txt').open('x',encoding='utf8')as f:f.write(str(exc)[:500])
        row['seconds']=round(time.monotonic()-clock,2)
        pin(receipt,row)
        print(k,method,row.get('failure','ok'),list(row['output']),row['seconds'],flush=True)
if __name__=='__main__':
    for arg in sys.argv[1:]:
        if arg=='prepare':prepare()
        elif arg=='plan':print('registered',plan()[1],flush=True)
        else:
            args=arg.split('.')
            batch(args[0],args[1]if len(args)>1 else 'all')
