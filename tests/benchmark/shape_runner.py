"""Independent file reserve. Import the unmodified reader routines. Each
of the folders and original score programs remains a separate object.
Use the code and labels from the second reader study, including all
normalizations, tolerances and failures. No PDF enters a report."""
from pathlib import Path
from collections import Counter
import os,sys,traceback,subprocess,hashlib,json,gc,fitz
import second_runner as launch
import second_stage as stage
import second_catalog as repair
import second_grade as grade
from second_stage import read,signature,pin,here
root=here/'supplement-sheets'
assert root.resolve()==root and not root.is_symlink()
prior=here/'library'
stage.lib=launch.lib=repair.lib=grade.lib=root
names=['pf099','pf0paper','gamma','align','cloner','maforn','unique']
assert list(launch.phases)==['cover','mixed','inset']
launch.methods=grade.methods=names
def variants(t):
    yield t,'raw'
    if t in ('pf099','pf0paper','gamma'):yield t+'_all','suggested'
grade.variants=variants
def budget(n=3201):
    subprocess.run([sys.executable,here/'ramcheck.py',str(n),'26500'],check=True,stdout=subprocess.DEVNULL)
def files():
    m=read(root/'received.json')
    assert m['sample']==signature(root/'selected.json')=='bc9f8109792ad7ac02982b3946f7503f66b7f178c0ff041e9ee4b73fad70dc92'
    earlier=read(root/'selected.json')
    assert signature(here/'shape_sample.py')==earlier['selector']and signature(here/'reader-shapes.md')==earlier['plan']
    assert len(earlier['files'])==31 and set(earlier['files'])==set(m['entries'])
    for k,q in m['entries'].items():
        if q.get('sha256'):assert signature(root/'raw'/k/'read.pdf')==q['sha256']
    return m['entries']
def choose(version=''):
    # Keep both proofs BEFORE inspecting the reserve.
    if not version:version=read(root/'preflight.json')['version']
    assert version.startswith('edition')and version.isalnum()
    source=here/version
    h=signature(source/'experiment.json')
    plan=read(source/'experiment.json')
    for key,f in plan['code'].items():assert signature(here/key)==f
    assert plan['base']['qa']==signature(here/'test99.html')
    assert plan['base']['original']==signature(here/'v099.html')
    assert plan['staged']['qa']==signature(source/'qa/test.html')and plan['staged']['original']==signature(source/'dist/PageFerry.html')
    prev=read(prior/'register.json')
    assert signature(prior/'register.json')=='401c9474a150834eccd3bf52a25220223cb18524798e4869f95b261353c436d9'
    assert all(signature(here/k)==v for k,v in prev['source'].items())
    assert all(signature(f)==prev['external'][k] for k,f in [('maforn',launch.MAF),('gamma_local',Path('tests/gamma_local.py')),('gamma_review',Path('tests/gamma_review.py'))])
    anchor=dict(version=version,experiment=h,tools=names,launcher=signature(Path(__file__)),earlier=signature(prior/'register.json'),selection=signature(root/'selected.json'),received=signature(root/'received.json'))
    if not (root/'preflight.json').exists():
        assert not(root/'controls').exists()and not(root/'out').exists()
    pin(root/'preflight.json',anchor)
    pin(root/'implementation.json',(source/'experiment.json').read_bytes())
    return source
def probe(version,tag):
    raw=(here/'test99.html'if tag=='pf099'else version/'qa/test.html')
    token=b'window.testing={completeXref'
    data=raw.read_bytes();assert data.count(token)==1
    hook=(here/'second_hook.js').read_bytes()
    code=pin(root/(tag+'.html'),data.replace(token,hook+token))
    return dict(qa=signature(raw),instrumented=code)
def prepare():
    choose()
    entries=files()
    summary={};variants={};edits={};issues={}
    common=dict(parent=signature(root/'received.json'),code=signature(here/'second_stage.py'))
    for k,v in sorted(entries.items()):
        folder=root/'controls'/k
        note=folder/'seen.json'
        if not note.is_file():
            budget()
            pin(note,stage.inspect(k,v))
        info=summary[k]=read(note)
        print(k,info['status'],info.get('n',0),flush=True)
        if info['status']!='ok':continue
        experiments=variants[k]={}
        for mode in launch.phases:
            test=k+'-'+mode
            receipt=folder/(mode+'.json')
            if not receipt.exists():
                budget()
                try:details=stage.build(k,mode)
                except (AssertionError,RuntimeError,ValueError,TypeError,OverflowError)as ex:
                    details=dict(status=type(ex).__name__,at=traceback.extract_tb(ex.__traceback__)[-1].lineno)
                pin(receipt,details)
            result=experiments[mode]=read(receipt)
            if result['status']=='ok':continue
            print('initial target failure',test,result,flush=True)
            if result==dict(status='AssertionError',at=121)and mode in ('cover','mixed'):
                dest=folder/(mode+'.catalog.json')
                if not dest.is_file():
                    budget()
                    try:revision=repair.make(k,mode)
                    except (AssertionError,RuntimeError,ValueError,TypeError,OverflowError)as ex:
                        revision=dict(status=type(ex).__name__,at=traceback.extract_tb(ex.__traceback__)[-1].lineno)
                    pin(dest,revision)
                revision=read(dest)
                if revision['status']=='ok':edits[test]=revision;continue
                result=revision
            issues[test]=result
        fitz.TOOLS.store_shrink(95);gc.collect()
    pin(root/'inspect.json',dict(**common,rows=summary))
    pin(root/'targets.json',dict(**common,rows=variants))
    pin(root/'catalog-copy.json',dict(entries=edits,rejections=issues,parent=signature(root/'targets.json'),code=signature(here/'second_catalog.py')))
    print('seen',Counter(z['status']for z in summary.values()),'repaired',sorted(edits),'unavailable',sorted(issues),flush=True)
    freeze()
def freeze():
    source=choose();inputs=files()
    table=grade.targets()
    seen=read(root/'inspect.json')['rows']
    assert set(table)=={k for k,q in seen.items()if q['status']=='ok'}
    tasks={}
    for k,t in table.items():
        assert set(t)==set(launch.phases)
        for mode,b in t.items():
            if b['status']!='ok':continue
            assert b['inputs'][0]==inputs[k]['sha256'] and b['n']==seen[k]['n']
            tasks[k+'-'+mode]=b['inputs']
    rebuilt=read(root/'catalog-copy.json')
    assert set(tasks)|set(rebuilt['rejections'])=={k+'-'+m for k in table for m in launch.phases}
    apps={m:probe(source,m)for m in ['pf099','pf0paper']}
    assert apps['pf099']==read(prior/'register.json')['apps']['pf099']
    info=dict(order=signature(root/'selected.json'),cohort=signature(root/'inspect.json'),stages=launch.phases,methods=names,apps=apps,tasks=tasks,cloner='1.26.7',
        gate=signature(root/'preflight.json'),targets=signature(root/'targets.json'),rebuilt=signature(root/'catalog-copy.json'))
    reg=root/'register.json'
    if not reg.is_file():assert not (root/'out').exists()
    pin(reg,info)
    print('sealed',len(tasks),signature(reg),flush=True)
    return info
launch.freeze=grade.freeze=freeze
def mark():
    conf=freeze()
    for k in conf['tasks']:
        for method in names:
            assert (root/'out'/method/k/'run.json').is_file()
    grade.grade(False)
if __name__=='__main__':
    what=sys.argv[1]
    if what=='seal':choose(sys.argv[2]);print('chosen',signature(root/'preflight.json'))
    elif what=='prepare':prepare()
    elif what=='check':freeze()
    elif what=='grade':mark()
    else:launch.main(what)
