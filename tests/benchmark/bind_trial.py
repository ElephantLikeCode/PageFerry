"""Freeze all cases for two further comparisons. No tuning after registration.
Use PF_LAB=<round05>/remit or bind40. The component comparisons keep their 
engine labels and version numbers. No private data or inputs allowed.
"""
from pathlib import Path
import os,sys,re,shutil,importlib.util
import run
from run import DATA,read,sha,save,HERE,subprocess
ppr=DATA.name=='bind40'
assert DATA.name in ('bind40','remit')and DATA.parent==HERE and DATA.resolve()==DATA
sys.modules.setdefault("bind_trial",sys.modules[__name__])
original=run.available
def permitted(g,limit=''):
    assert g=='hold'
    if not ppr:
        for d,files,sigs in original(g,limit):
            stamp=read(d/'lock.json')
            assert re.fullmatch('rc[01][01][01]',d.name) and stamp['group']=='controls' and stamp['n']==18
            assert sha(d/'lock.json')==read(DATA/'before.json')['cases'][d.name]
            yield d,files,sigs
        return
    doc=read(DATA/'before.json')
    assert doc['sample']==sha(DATA/'chosen.json')
    for key,v in doc['books'].items():
        assert re.fullmatch('ar3[0-9][0-9]',key)and 333<=int(key[2:])==v['order']<373
        if not v['n']or(limit and not re.fullmatch(limit,key)):continue
        d=DATA/'pairs'/key;lock=read(d/'lock.json')
        assert d.resolve()==d and v['receipt']==sha(d/'lock.json')
        assert lock['split']=='hold'and not lock['personal']and lock['group']=='paper'and lock['n']==v['n']and lock['original']==v['raw']
        files=[d/'old.pdf',d/'new.pdf']
        assert [sha(q)for q in files]==lock['input_sha256']and all(q.resolve()==q for q in files)
        yield d,files,lock['input_sha256']
run.available=permitted
import hypo_score as h
homes={'pf058':'release-test.html','pf099':'test99.html','pfprobe':'paragraphD/qa/test.html'}
qa={k:Path(v).name if k!='pfprobe'else'probe.html'for k,v in homes.items()}
tools=['pf099','pfprobe','gamma','margin','zotero','margin11']
def freeze():
    activity=read(DATA/'before.json')
    if ppr:
        assert activity['sample']==sha(DATA/'chosen.json')=='1974115db94a30ea0e36c235ca80584cba96c7ff03daf1ae964cfbc757c88e83'
        assert len(activity['books'])+len(activity['missing'])==40
        s=read(DATA/'chosen.json')
        assert len(s['selected'])==40
        assert all(sha(HERE/k)==v for k,v in s['code'].items())
    else:
        assert sha(DATA/'before.json')=='8af9620d0d7d09d6c7e93a15fee287d620dc205e23f7648ce9e3c457d8589a18'
        assert activity['generator']==sha(HERE/'remit_stage.py')and activity['scope']==sha(HERE/'remit.md')
        assert len(activity['cases'])==8
    exp=HERE/'paragraphD'/'experiment.json'
    m=read(exp)
    assert sha(exp)=='0da8d6e4ddec7ed2d88d712d8ce4b998186bd6c7c9d6d22bf878bbd0f8859873'
    assert m['builder']==sha(HERE/'bind40_make.py')and m['addon']==__import__('hashlib').sha256((HERE/'bind40_bridge.js').read_text('utf8').encode('utf8')).hexdigest()
    assert m['staged']['original']==sha(HERE/'paragraphD/dist/PageFerry.html')
    expected={'pf058':'54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2','pf099':m['base']['qa'],'pfprobe':m['staged']['qa']}
    apps={}
    for k,v in qa.items():
        f=DATA/v
        if not f.exists():shutil.copyfile(HERE/homes[k],f)
        assert sha(f)==expected[k]
        apps[v]=expected[k]
    files='bind_trial.py bind_read.py bind40_make.py bind40_bridge.js run.py grade.py zotero_engine.py zotero_engine.mjs gamma_review.py gamma_local.py proposals.mjs match.mjs hypo_score.py hypo_source.py hypo_adapter.js hypo_trial.mjs ledger_full.py extension_rows.py'.split()
    code={k:sha(Path(importlib.util.find_spec(k[:-3]).origin)if k.startswith('gamma_')else HERE/k)for k in files}
    seq={d.name:sha(d/'lock.json')for d,_,_ in permitted('hold')}
    assert seq
    h.groups=['hold'];h.seal()
    plan=dict(registered=sha(DATA/'before.json'),reader=sha(exp),books=seq,code=code,apps=apps,bindings=qa,tools=tools,
           selection=['hypothesis','quote'],selectorSeal=sha(DATA/'selector/before.json'),paired=6000)
    target=DATA/'registration.json'
    if not target.exists():
        assert not list(DATA.glob('outputs/*/*/run.json'))and not list(DATA.glob('selector/*[0-9].json'))
        save(target,plan)
    assert read(target)==plan
    print('registered',DATA.name,len(seq),sha(target),flush=True)
    return plan
def launch(cmd):
    reg=sys.modules[__name__]
    reg.freeze()
    if cmd=='register':return
    assert cmd in ('pf099','pfprobe','engines','margin','selector','gamma','ledger')
    import grade
    def score(tag):
        group=grade.collect('hold',[tag],True)
        plan=read(DATA/'registration.json')
        count=sum(read(DATA/'pairs'/name/'lock.json')['n']for name in plan['books'])
        assert len(group)==count*len(grade.outputs(tag))
        grade.brief(group)
    def budget(mem):
        subprocess.run([sys.executable,HERE/'ramcheck.py',str(mem),'24300'],stdout=subprocess.DEVNULL,check=True)
    if cmd=='ledger':
        budget(3700)
        import bind_read
        bind_read.inspect(False)
    elif cmd=='engines':
        import zotero_engine as z
        for d,_,_ in permitted('hold'):
            if any(not(DATA/'outputs'/k/d.name/'run.json').exists() for k in ('zotero','margin11')):
                budget(3600)
                z.run_group('hold',d.name)
        score('zotero');score('margin11')
    elif cmd=='selector':
        os.environ['PF_TEST']=str(DATA/'release-test.html')
        budget(4050)
        subprocess.run(['node',HERE/'hypo_trial.mjs','hold'],check=True)
        reg.h.grade(False)
    elif cmd=='gamma':
        import gamma_local
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        budget(3700)
        run.run(['gamma'],'hold')
        for d,_,_ in permitted('hold'):
            done=DATA/'outputs'/cmd/d.name/'run.json'
            if done.exists()and 'pause'in read(done):
                print('honor local rate limit before resuming',flush=True);sys.exit(4)
        score('gamma')
    elif cmd in ('pf099','pfprobe','margin'):
        if cmd in reg.qa:os.environ['PF_TEST']=str(DATA/reg.qa[cmd])
        for d,_,_ in permitted('hold'):
            if not (DATA/'outputs'/cmd/d.name/'run.json').is_file():
                budget(3700 if cmd in reg.qa or cmd=='pdfanno'else 3180)
                run.run([cmd],'hold',re.escape(d.name))
        score(cmd)
    else:raise ValueError('Unknown method')
if __name__=='__main__':launch(sys.argv[1])
