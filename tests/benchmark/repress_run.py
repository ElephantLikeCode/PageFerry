"""Execute the separate 12-title comparison on the locked scan inputs."""
from run import *
from pathlib import Path
import scan_engine as runner, scan_score as scorer, scan_default as defaults, repress_stage
lab=DATA.name
assert lab=='repress'and DATA.parent==runner.directory.parent
groups=repress_stage.groups
methods=['pf082','pf078','fixed','align','exactmap','cloner','maforn','gamma']
apps={'pf082':['test82.html','efab110449f35fcffb63e43bb7ae1dd2751171624b9b0b683f2248180e12d1df'],
      'pf078':['test78.html','6888cdcaa2a275a2965476945739263176e62cf0a5d1f7edfb07523cb35a2a56']}
def seal():
    ready=read(DATA/'ready.json')
    assert ready['code']==sha(HERE/'repress_stage.py')
    assert ready['parser']==sha(HERE/'scan_stage.py')
    assert ready['source']==sha(DATA/'source.json')
    assert read(DATA/'source.json')['lock']==sha(DATA/'chosen.json')
    assert read(DATA/'chosen.json')['terms']==sha(HERE/'repress-plan.md')
    assert read(DATA/'chosen.json')['second']==sha(DATA.parent/'press/chosen.json')
    assert read(DATA/'chosen.json')['third']==sha(DATA.parent/'bindery/chosen.json')
    assert read(DATA/'chosen.json')['prior']==sha(DATA.parent/'scans/chosen.json')
    for file,digest in apps.values():assert digest==sha(DATA.parent/file)
    index={}
    for group in groups:
        for d,files,sigs in available(group):
            pin=ready['inputs'][d.name]
            assert pin['split']==group and pin['inputs']==sigs and pin['truth']==sha(d/'truth.json')
            assert pin['lock']==sha(d/'lock.json')
            index[d.name]=pin
    # Preserve any empty books and their input files in the register.
    expected={k:v for k,v in ready['inputs'].items()if v['n']}
    empty={k:v for k,v in ready['inputs'].items()if not v['n']}
    assert index==expected and len(index)+len(empty)==60
    for name,pin in empty.items():
        folder=DATA/'pairs'/name
        assert read(folder/'truth.json')=={} and pin['truth']==sha(folder/'truth.json')
        assert pin['inputs']==[sha(folder/k)for k in ('old.pdf','new.pdf')]
    names=['repress_run.py','repress_fetch.py','repress_stage.py','scan_stage.py','scan_engine.py',
           'scan_default.py','scan_score.py','run.py','match.mjs','cloner_modes.py']
    code={k:sha(HERE/k)for k in names}
    code.update(gamma=sha(Path(runner.gamma_local.__file__)),client=sha(Path(runner.gamma_review.__file__)))
    sealfile=DATA/'before.json'
    stamp=dict(ready=sha(DATA/'ready.json'),methods=methods,groups=groups,apps=apps,code=code,lab=lab)
    if sealfile.is_file():assert read(sealfile)==stamp
    else:
        assert not list(DATA.glob('outputs/*/*/run.json'))
        save(sealfile,stamp)
    print(lab,len(index),sum(v['n']for v in index.values()),sha(sealfile),flush=True)
    return index
if __name__=='__main__':
    runner.groups=scorer.groups=groups
    runner.methods=scorer.methods=methods
    runner.apps=scorer.apps=apps
    scorer.seal=seal
    index=seal()
    for name in sys.argv[1:]:
        if name=='prepare':continue
        if name in methods:
            if name=='gamma':defaults.run_scan(index)
            else:runner.compare(name,index)
        elif name=='score':scorer.audit(False)
        elif name=='partial':scorer.audit(True)
        else:raise ValueError('unregistered tool')
