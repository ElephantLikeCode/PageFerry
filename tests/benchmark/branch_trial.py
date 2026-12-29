"""Exploratory repeated form controls. No measurement overwrites on retry."""
from run import *
import grade,zotero_engine,pdfanno_text,cloner_modes
assert DATA.name=='branches'
apps={'pf071':['ef39c8982e91652fb3dbbd91753d1f59cac1e6370f008ca18aa32a5936b599c6','c561e4b26ea2d9d352a45b2881d3ee697f49ad250cfcfd2ccf93498b8d33ba5d'],
      'pf072':['54a6f52bf07af9654ba6717e64651f1b832a32b9f66e1638e9f865a4d7ae7939','d0d3f973f00e7ab31fef5cfe3f7c403855e5edbab359d2edfaf519a2c88d5904']}
strategies=list(apps)+['gamma','margin11','zotero','margin','align','exactmap','fixed','cloner','maforn','pdfanno']
driver=HERE/'using_files.mjs'
def seal():
    ready=read(DATA/'ready.json')
    assert ready['source']==sha(HERE/'branches.py')
    assert ready['maker']==sha(Path('tests/proofreading.py'))
    for name,(test,app)in apps.items():
        assert sha(DATA.parent/('v'+name[2:]+'.html'))==app
        assert sha(DATA.parent/('test'+name[3:]+'.html'))==test
    sources={}
    for d,fs,sigs in available('branches'):
        entry=read(d/'lock.json')
        label=entry['condition']
        assert entry['n']==252 and entry['personal']is False
        pin=ready['inputs'][label]
        assert pin['lock']==sha(d/'lock.json')and pin['truth']==sha(d/'truth.json')and pin['inputs']==sigs
        sources[d.name]=label
    assert len(sources)==5
    record=DATA/'plan.json'
    runners=['branch_trial.py','using_files.mjs','run.py','match.mjs','grade.py','zotero_engine.py','zotero_engine.mjs','cloner_modes.py','pdfanno_text.py']
    plan=dict(suite=sha(DATA/'ready.json'),apps=apps,strategies=strategies,pairs=sources,code={p:sha(HERE/p)for p in runners})
    if record.exists():assert read(record)==plan
    else:
        assert not list((DATA/'outputs').glob('*/*/run.json'))
        save(record,plan)
    return plan
def budget(amount=3570):
    subprocess.run([sys.executable,HERE/'ramcheck.py',str(amount),'8550'],check=True,stdout=subprocess.DEVNULL)
def cards(name):
    path=DATA.parent/('v'+name[2:]+'.html')
    for d,fs,sigs in available('branches'):
        out=DATA/'carded'/name/d.name
        out.mkdir(exist_ok=True,parents=True)
        f=out/'run.json'
        if f.exists():
            assert read(f)['input']==sigs;continue
        budget()
        meta=dict(input=sigs,app=sha(path))
        try:
            job=subprocess.run(['node',driver,path,*fs,out,'cards'],timeout=500,capture_output=True)
            (out/'ui.log').write_bytes(job.stderr+job.stdout)
            meta['ok']=job.returncode==0
            if not meta['ok']:meta['error']='exit'
        except subprocess.TimeoutExpired:meta.update(ok=False,error='timeout')
        meta['files']={p.name:sha(p)for p in out.iterdir()if p.name in ('record.json','interaction.json','raw.pdf')}
        assert sigs==[sha(p)for p in fs]
        save(f,meta)
        print('UI',name,d.name,meta['ok'],flush=True)
def launch(method):
    seal()
    if method=='prepare':return
    if method.startswith('cards'):
        name="pf0"+method[5:]
        assert name in apps
        return cards(name)
    if method=='agents':
        engines=['zotero','margin11']
        for d,fs,sigs in available('branches'):
            budget()
            zotero_engine.run_group('branches',d.name)
    elif method=='coordinates':
        engines=['align','exactmap']
        budget()
        cloner_modes.normalized('branches')
    elif method=='gamma':
        import gamma_local
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        engines=[method]
        budget()
        run([method],'branches')
        for d,fs,sigs in available('branches'):
            f=DATA/'outputs'/method/d.name/'run.json'
            if f.exists()and 'pause'in read(f):
                print('paused',flush=True);sys.exit(4)
    else:
        assert method in (set(strategies)-{'align','exactmap','zotero','margin11','gamma'})
        engines=[method]
        if method in apps:os.environ['PF_TEST']=str(DATA.parent/('test'+method[3:]+'.html'))
        for d,fs,sigs in available('branches'):
            budget(3660 if method in apps else 3180)
            run([method],'branches',d.name)
    rows=grade.collect('branches',engines,True)
    assert len(rows)==5*252*sum(len(grade.outputs(code))for code in engines)
    grade.brief(rows)
    if method=='pdfanno':pdfanno_text.inspect('branches')
if __name__=='__main__':
    for t in sys.argv[1:]:launch(t)
