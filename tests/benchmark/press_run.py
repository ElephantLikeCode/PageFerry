"""Use the original scan runners without changing their measured paths.
First: PF_LAB=.../proof68 (same input files, separately labelled replay).
Second: PF_LAB=.../press (16 reserved works, all eight profiles).
"""
from run import *
from pathlib import Path
import shutil
import scan_engine as runner,scan_score as scorer,scan_default as defaults,press_stage
lab=DATA.name
assert lab in ('proof68','press') and DATA.parent==runner.directory.parent
extra={'pf068':['test68.html','08738b25a8952bf7bad5707761b40dd50070fcd08cbf42efea83b3b10451a60c']}
if lab=='proof68':
    groups=runner.groups
    methods=['pf068']
    apps=extra
else:
    groups=press_stage.groups
    methods=['pf066','pf068','fixed','align','exactmap','cloner','maforn','gamma']
    apps={**extra,'pf066':runner.apps['pf066']}
def copy(source,target):
    assert source.is_file()and not source.is_symlink()
    assert target.resolve().is_relative_to(DATA)and not target.is_symlink()
    if not target.exists():shutil.copyfile(source,target)
    assert sha(source)==sha(target)
def old():
    assert lab=='proof68'
    base=DATA.parent/'scans'
    ready=read(base/'ready.json')
    assert read(base/'before.json')['ready']==sha(base/'ready.json')
    DATA.mkdir(exist_ok=True)
    copy(base/'ready.json',DATA/'ready.json')
    for label,info in ready['inputs'].items():
        assert re.fullmatch(r'oc[0-9]{2}-[a-z]+',label)
        home=DATA/'pairs'/label
        home.mkdir(parents=True,exist_ok=True)
        for f in ['old.pdf','new.pdf','truth.json','lock.json']:copy(base/'pairs'/label/f,home/f)
def seal():
    ready=read(DATA/'ready.json')
    if lab=='proof68':assert sha(DATA/'ready.json')==sha(DATA.parent/'scans'/'ready.json')
    else:
        assert ready['code']==sha(HERE/'press_stage.py')
        assert ready['parser']==sha(HERE/'scan_stage.py')
        assert ready['source']==sha(DATA/'source.json')
        assert read(DATA/'source.json')['lock']==sha(DATA/'chosen.json')
        assert read(DATA/'chosen.json')['terms']==sha(HERE/'press-plan.md')
    for file,digest in apps.values():assert digest==sha(DATA.parent/file)
    index={}
    for group in groups:
        for d,files,sigs in available(group):
            pin=ready['inputs'][d.name]
            assert pin['split']==group and pin['inputs']==sigs and pin['truth']==sha(d/'truth.json')
            assert pin['lock']==sha(d/'lock.json')
            index[d.name]=pin
    assert index==ready['inputs']and len(index)==(70 if lab=='proof68'else 64)
    names=['press_run.py','press_fetch.py','press_stage.py','scan_stage.py','scan_engine.py',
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
    if sys.argv[1]=='prepare'and lab=='proof68':old()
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
