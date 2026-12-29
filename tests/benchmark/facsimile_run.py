"""Run the same pen readers on paired image backgrounds. One tool at a time."""
from run import *
import pen_run as runner,facsimile_grade as judge
stages=['stationary','unpacked','reduced','editor','reprint','mixed']
assert DATA.name=='facsimile'and DATA.parent==Path(os.environ.get('PF_FIRST','local/round05')).resolve()
apps={'pf078':'test78.html','pf079':'test79.html'}
names=['pf078','pf079','cloner','fixed','align','exactmap','maforn','zotero','margin11','gamma']
def register():
    catalog=read(DATA/'catalogue.json')
    assert len(catalog)==72
    records={}
    workload={}
    for split in stages:
        n=0;marks=0;strokes=0;points=0
        for folder,files,values in available(split):
            key=folder.name
            assert re.fullmatch('fn[0-9]{2}'+split,key)
            lock=read(folder/'lock.json')
            assert lock==catalog[key]and sha(folder/'lookup.json')==lock['map']and values==lock['input_sha256']
            assert lock['n']==56 and len(lock['sheets'])==4
            records[key]=sha(folder/'lock.json')
            n+=1;marks+=lock['n'];strokes+=lock['strokes'];points+=lock['vertices']
        assert n==12 and marks==672
        workload[split]=dict(books=n,marks=marks,strokes=strokes,vertices=points)
    assert len(set(v['strokes']for v in workload.values()))==1 and len(set(v['vertices']for v in workload.values()))==1
    path=DATA/'prior.json'
    code=['facsimile_stage.py','facsimile_grade.py','facsimile_run.py','facsimile-plan.md','pen_run.py','pen_score.py',
           'run.py','native_score.py','native_pairs.py','match.mjs','cloner_modes.py','zotero_engine.py','zotero_engine.mjs']
    versions={k:sha(DATA.parent/v)for k,v in apps.items()}
    assert all(read(DATA.parent/('build'+k[-2:]+'.json'))['test']==v for k,v in versions.items())
    value=dict(catalogue=sha(DATA/'catalogue.json'),registered=sha(DATA/'registered.json'),files=records,apps=versions,
        tools=names,groups=stages,work=workload,scripts={k:sha(HERE/k)for k in code})
    if path.exists():assert read(path)==value
    else:
        assert not list((DATA/'outputs').glob('*/*/run.json'))
        save(path,value)
    return value
def budget(n):
    subprocess.run([sys.executable,HERE/'ramcheck.py',str(n),'16800'],check=True,stdout=subprocess.DEVNULL)
def guarded(g):
    for folder,files,sigs in available(g):
        if not (DATA/'outputs'/task/folder.name/'run.json').is_file():
            budget(3700 if task in apps or task in ('zotero','margin11','gamma')else 3180)
        yield folder,files,sigs
def main(job):
    global task
    task=job
    first=register()
    for mod in [judge,runner]:
        mod.APPS=apps;mod.GROUPS=tuple(stages);mod.TOOLS=names
        mod.seal=lambda:first
    runner.available=guarded
    print('registered',len(first['files']),first['work'][stages[0]],sha(DATA/'prior.json'),flush=True)
    if task=='prepare':return
    for g in stages:
        print(g,flush=True)
        if job in ('score','partial'):
            budget(3180)
            judge.report(g,names+['zotero_top','margin11_top'],job=='partial')
        else:
            assert task in names
            runner.compare(g,task)
    assert register()==first
if __name__=='__main__':
    for action in sys.argv[1:]:main(action)
