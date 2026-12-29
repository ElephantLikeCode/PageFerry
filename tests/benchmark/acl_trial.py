"""Fixed tools on ACL v1 and v2. Registration requires all reference
records and the separate development gate. No method sees reference
positions. Clients get two anonymous PDFs. Only public or generated
material, never a path to a user's collection.
"""
from acl_fetch import base,here,read,pin,sha
from pathlib import Path
import os,sys,re,time,subprocess,gc,importlib.util
if os.name=='nt':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetErrorMode(k.GetErrorMode()|2)
import run
assert run.DATA==base==base.resolve()and run.HERE==here
assert base.parent==here and not base.is_symlink()
def available(group,limit=''):
    assert group=='hold'
    info=read(base/'combined.json')
    assert info['plan']==sha(base/'reference.json')
    for label,v in sorted(info['books'].items()):
        if v['status']!='ok'or (limit and not re.fullmatch(limit,label)):continue
        d=base/'pairs'/label
        assert re.fullmatch('ac[0-3][0-7]',label) and d.resolve()==d
        assert v['lock']==sha(d/'lock.json')
        q=read(d/'lock.json')
        assert q['n']==v['n'] and q['n'] and q['kind']==v['kind']
        assert q['split']=='hold'and q['group']=='edition'and q['personal']is False
        files=[d/'old.pdf',d/'new.pdf']
        assert all(p.resolve()==p for p in files)
        assert [sha(t)for t in files]==q['input_sha256']==v['input']
        yield d,files,v['input']
run.available=available
import grade,hypo_score,fitz
hypo_score.groups=['hold']
regular=['pf099','gamma','margin','zotero','margin11','unique','cloner','align','maforn','pdfanno']
def freeze():
    assert sha(base/'selection.json')=='72f66f3bb8283ab361214faf1a458143bddbdb76d214c9a2fa027745db0711f5'
    q=read(base/'reference.json')
    assert q['source']==sha(base/'received.json') and all(sha(here/k)==t for k,t in q['code'].items())
    records=read(base/'combined.json')
    assert records['supplement']==sha(base/'delimiter/plan.json')
    spec=read(base/'delimiter/plan.json')
    assert spec['initial']==sha(base/'inputs.json')and spec['repair']==sha(here/'acl_boundary.py')
    new=read(here/'word-development/assessment.json')
    edition=read(here/'englishB/experiment.json')
    assert sha(here/'englishB/experiment.json')=='8159544f2ca191ef65aa38fac19f3703e586fe00de08273fd135716b47b45f5c'
    assert new['app']==edition['staged']['qa'] and new['settled']
    homes={'pf058':'release-test.html','pf099':'test99.html'}
    methods=regular.copy()
    if new['eligible']:
        methods.append('pfwordB')
        homes['pfwordB']='englishB/qa/test.html'
    apps={k:sha(here/f)for k,f in homes.items()}
    assert apps['pf099']==edition['base']['qa']
    if new['eligible']:assert apps['pfwordB']==new['app']
    pin(base/'release-test.html',(here/homes['pf058']).read_bytes())
    records={d.name:sha(d/'lock.json')for d,files,inputs in available('hold')}
    assert records
    hypo_score.seal()
    code='acl_trial.py acl_measure.py shuffle.py acl_stage.py acl_boundary.py grade.py run.py match.mjs second_runner.py copy_runner.py copy_grade.py gamma_local.py gamma_review.py margin_source.py proposals.mjs zotero_engine.py zotero_engine.mjs hypo_score.py hypo_adapter.js hypo_source.py hypo_trial.mjs ledger_full.py'.split()
    manifest={k:sha(here/k if k not in ('gamma_review.py','gamma_local.py','margin_source.py','shuffle.py')else Path(importlib.util.find_spec(k[:-3]).origin))for k in code}
    record=dict(books=records,scripts=manifest,apps=apps,paths=homes,methods=methods,selectors=['hypothesis','quote'],
        prep=sha(base/'combined.json'),registration=sha(base/'selection.json'),selectorsLock=sha(base/'selector/before.json'),
        evidence=sha(here/'word-development/assessment.json'),version=sha(here/'englishB/experiment.json'),cloner='1.26.7',draws=6000)
    reg=base/'registration.json'
    if not reg.exists():assert not list(base.glob('outputs/*/*/run.json'))
    print('roster',len(records),pin(reg,record),flush=True)
    return record
def budget(size):
    subprocess.run([sys.executable,here/'ramcheck.py',str(size),'26500'],check=True,stdout=subprocess.DEVNULL)
def native(tool,d,files,inputs):
    import second_runner
    folder=base/'outputs'/tool/d.name;dest=folder/'run.json'
    if dest.exists():
        assert read(dest)['input_sha256']==inputs
        return
    assert not folder.exists()
    folder.mkdir(exist_ok=True,parents=True)
    start=time.monotonic()
    try:
        if tool in ('cloner','align'):extra=second_runner.patched(files,folder,tool=='cloner')
        elif tool=='unique':
            second_runner.lift(files,folder,None)
            extra={}
        else:raise ValueError(tool)
        outcome=dict(ok=True,**extra)
    except Exception as e:
        outcome=dict(ok=False,error=type(e).__name__)
    assert inputs==[sha(f)for f in files]
    record=dict(tool=tool,input_sha256=inputs,key=d.name,sec=round(time.monotonic()-start,3),**outcome,
                out={p.name:sha(p)for p in folder.glob('*.pdf')})
    pin(dest,record)
    print(d.name,tool,record['sec'],record.get('error','ok'),flush=True)
def trial(label):
    cfg=freeze()
    if label=='register':return
    if label=='selector':
        budget(3900)
        os.environ['PF_TEST']=str(base/'release-test.html')
        subprocess.run(['node',here/'hypo_trial.mjs','hold'],check=True)
        return
    if label=='gamma':
        import gamma_local
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        budget(3700)
        run.run(['gamma'],'hold')
        for d,_,_ in available('hold'):
            record=read(base/'outputs/gamma'/d.name/'run.json')
            if 'pause'in record:raise SystemExit(8)
        return
    if label=='engines':
        import zotero_engine as z
        assert z.available is available
        for d,_,_ in available('hold'):
            if any(not (base/'outputs'/m/d.name/'run.json').is_file()for m in ['zotero','margin11']):
                budget(3600);z.run_group('hold',d.name)
        return
    assert label in cfg['methods'] and label not in ('zotero','margin11')
    if label in cfg['paths']:os.environ['PF_TEST']=str(here/cfg['paths'][label])
    for d,files,inputs in available('hold'):
        if not(base/'outputs'/label/d.name/'run.json').exists():
            budget(3700 if label.startswith('pf')or label in ('cloner','align','pdfanno')else 3350)
            if label in ('cloner','align','unique'):native(label,d,files,inputs)
            else:run.run([label],'hold',d.name)
            gc.collect();fitz.TOOLS.store_shrink(90)
if __name__=='__main__':trial(sys.argv[1])
