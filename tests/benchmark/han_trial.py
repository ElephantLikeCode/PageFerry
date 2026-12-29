"""A separate public textbook ledger. No private files are admissible."""
from run import *
import gamma_local,grade,hypo_score as h
import shutil,importlib.util
qa={'pf058':'release-test.html','pf068':'test68.html','pf078':'test78.html'}
expected=['54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2','08738b25a8952bf7bad5707761b40dd50070fcd08cbf42efea83b3b10451a60c','6888cdcaa2a275a2965476945739263176e62cf0a5d1f7edfb07523cb35a2a56']
series=list(qa)+' gamma cloner fixed align exactmap maforn margin margin11 zotero pdfanno'.split()
assert DATA.name=='hanbook' and DATA.parent==Path(os.environ.get('PF_FIRST','local/round05')).resolve()
def freeze():
    flow=read(DATA/'inputs.json')
    assert flow['original']==sha(DATA/'order.json')and flow['copies']==sha(DATA/'editions.json')
    assert flow['method']==sha(HERE/'han_stage.py')and len(flow['files'])==5
    for k,value in flow['helpers'].items():assert sha(HERE/k)==value
    books={d.name:sha(d/'lock.json')for d,_,_ in available('reviews')}
    assert books and books=={k:v['lock']for k,v in flow['files'].items()if v.get('drawn')}
    code=['han_trial.py','reference_collect.py','reference_finish.py','run.py','grade.py','gamma_review.py','cloner_modes.py',
          'zotero_engine.py','zotero_engine.mjs','proposals.mjs','match.mjs','hypo_score.py','hypo_source.py',
          'hypo_adapter.js','hypo_trial.mjs','pdfanno_text.py','ledger_full.py','hanbook-plan.md']
    signatures={k:sha(Path(importlib.util.find_spec('gamma_review').origin)if k=='gamma_review.py'else HERE/k)for k in code}
    apps={}
    for k,t in zip(qa.values(),expected):
        dst=DATA/k
        if not dst.is_file():shutil.copyfile(DATA.parent/k,dst)
        assert sha(dst)==t
        apps[k]=t
    h.groups=['reviews'];h.seal()
    info=dict(registered=sha(DATA/'inputs.json'),books=books,code=signatures,apps=apps,bindings=qa,
          tools=series,selection=['hypothesis','quote'],selectorSeal=sha(DATA/'selector/before.json'))
    f=DATA/'registration.json'
    if f.exists():assert read(f)==info
    else:
        assert not list((DATA/'outputs').glob('*/*/run.json'))
        assert not list((DATA/'selector').glob('ar*.json'))
        save(f,info)
    print('registered',len(books),sum(v.get('drawn',0)for v in flow['files'].values()),len(series),sha(f),flush=True)
def budget(amount):
    subprocess.run([sys.executable,HERE/'ramcheck.py',str(amount),'12000'],check=True,stdout=subprocess.DEVNULL)
def measure(method):
    if method=='prepare':return
    if method=='selector':
        os.environ['PF_TEST']=str(DATA/'release-test.html')
        budget(4050)
        subprocess.run(['node',HERE/'hypo_trial.mjs','reviews'],check=True)
        return h.grade(False)
    if method in ('ledger','partial'):
        from reference_finish import summarize
        return summarize(method=='partial')
    if method=='engines':
        import zotero_engine
        engines=['zotero','margin11']
        for d,_,_ in available('reviews'):
            if any(not(DATA/'outputs'/name/d.name/'run.json').exists()for name in engines):
                budget(3600)
                zotero_engine.run_group('reviews',d.name)
    elif method=='coordinates':
        import cloner_modes
        engines=['align','exactmap'];budget(3520)
        cloner_modes.normalized('reviews')
    elif method=='gamma':
        engines=[method];budget(3630)
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        run([method],'reviews')
        for d,_,_ in available('reviews'):
            f=DATA/'outputs'/method/d.name/'run.json'
            if f.exists()and 'pause'in read(f):
                print('honor local rate limit',flush=True);sys.exit(4)
    else:
        assert method in set(series)-{'gamma','zotero','margin11','align','exactmap'}
        engines=[method]
        if method in qa:os.environ['PF_TEST']=str(DATA/qa[method])
        for d,_,_ in available('reviews'):
            if not(DATA/'outputs'/method/d.name/'run.json').exists():
                budget(3700 if method in qa or method=='pdfanno'else 3180)
                run([method],'reviews',d.name)
    result=grade.collect('reviews',engines,True)
    target=sum(read(d/'lock.json')['n']for d,_,_ in available('reviews'))
    assert len(result)==target*sum(len(grade.outputs(k))for k in engines)
    grade.brief(result)
    if method=='pdfanno':
        import pdfanno_text
        pdfanno_text.inspect('reviews')
if __name__=='__main__':
    freeze()
    for t in sys.argv[1:]:measure(t)
