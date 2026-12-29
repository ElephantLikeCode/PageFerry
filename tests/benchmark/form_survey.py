"""Additional reader comparison. The matcher never receives the reference."""
from pathlib import Path
import sys,os,gc,json,subprocess,hashlib,re,time
import second_runner as writer
import second_grade as judge
import second_stage as source
from second_stage import here,read,signature,Counter,fitz
cohorts={'library':'401c9474a150834eccd3bf52a25220223cb18524798e4869f95b261353c436d9',
         'supplement-sheets':'e8dfd3ce34acaa78a9d54371b1b98698dae3a899755425aa69615a429a1f9465'}
app='pf0form'
spec='routeE'
def put(path,value):
    assert path.resolve()==path and path.is_relative_to(here)and not path.is_symlink()
    raw=value if isinstance(value,bytes)else(json.dumps(value,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode()
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists():
        with path.open('xb')as f:f.write(raw)
    assert path.read_bytes()==raw
    return signature(path)
def locate(name):
    assert name in cohorts
    home=here/name
    source.lib=writer.lib=judge.lib=home
    return home,home/'mount-follow'
def register():
    original=here/spec
    receipt=read(original/'experiment.json')
    assert receipt['staged']=={'qa':'75be9182e97f32cacc52537fbce39ac2c28bbc1d2cd27f1c7eed5d4cd68466c5',
         'original':'7f2c619b1c5aacb133a474962960207f2e63c69f3cae98e252a3166b700c523c'}
    assert receipt['base']==read(here/'editionE/experiment.json')['staged']
    assert all(signature(here/k)==v for k,v in receipt['code'].items())
    path=original/'qa/test.html'
    assert signature(path)==receipt['staged']['qa']and signature(original/'dist/PageFerry.html')==receipt['staged']['original']
    body=path.read_bytes()
    marker=b'window.testing={completeXref'
    assert body.count(marker)==1
    test=body.replace(marker,(here/'second_hook.js').read_bytes()+marker)
    codes='form-study.md form_survey.py second_runner.py second_match.mjs second_hook.js second_stage.py second_grade.py copy_grade.py direct_original.py'.split()
    previous=read(here/'library/register.json')
    for k in codes[2:]:assert previous['source'][k]==signature(here/k)
    info={}
    for name,expected in cohorts.items():
        home,survey=locate(name)
        assert signature(home/'register.json')==expected
        plan=read(home/'register.json')
        check=put(survey/(app+'.html'),test)
        assert len(plan['tasks'])in [75,81]
        info[name]=dict(input=expected,cases=len(plan['tasks']),base=plan['apps']['pf099'],experiment=check)
    assert info['library']['base']==info['supplement-sheets']['base']
    assert info['library']['experiment']==info['supplement-sheets']['experiment']
    study=dict(arms=info,trial=signature(original/'experiment.json'),
            scripts={k:signature(here/k)for k in codes},primary=['supplement-sheets','inset','raw','full'])
    return put(here/'form-study.json',study),info
def run(name):
    stamp,info=register()
    home,folder=locate(name)
    jobs=read(home/'register.json')['tasks']
    apps={app:dict(instrumented=info[name]['experiment'])}
    for key in sorted(jobs,key=lambda k:(['inset','mixed','cover'].index(k.split('-')[1]),k)):
        item,phase=key.split('-')
        writer.lib=home
        if not(folder/'out'/app/key/'run.json').is_file():
            for f,s in zip(writer.path(item,phase),jobs[key]):
                assert signature(f)==s
                assert put(folder/f.relative_to(home),f.read_bytes())==s
        writer.lib=folder
        writer.execute(key,app,jobs[key],apps,None)
    print('completed',name,len(jobs),stamp,flush=True)
def form_variants(t):
    assert t==app
    yield t,'raw'
    yield t+'_all','suggested'
def slots(key,home,name,truth,dst,mode,proof):
    original=read(home/'out'/name/key/'run.json')
    p=home/'out'/name/key/(mode+'.pdf')
    if not original['ok']or original.get('cases',{}).get(mode,{}).get('error')or not p.exists():
        assert not proof or proof.get('status')!='ok'
        return []
    assert signature(p)==original['files'][p.name]
    with fitz.open(p)as view:
        acts=judge.scan(view)
        pts=judge.vis(dst,acts)
        results=judge.union_match(truth.before,acts,truth.body,truth.letters,pts)
        targets={obj['xref']for obj in results}
        if proof is not None:assert judge.group(results)==proof['full']
        assert len(targets)==len(results)
        return [j+1 for j,x in enumerate(truth.before)if x['xref']in targets]
def score(name,key):
    home,folder=locate(name)
    assert signature(home/'register.json')==cohorts[name]
    jobs=read(home/'register.json')['tasks']
    k,phase=key.split('-')
    files=writer.path(k,phase)
    assert [signature(z)for z in files]==jobs[key]
    book=judge.targets()[k][phase]
    src=home/'out/pf099'/key/'run.json'
    assert read(src)['inputs']==jobs[key]
    judge.lib=folder
    judge.variants=form_variants
    with fitz.open(files[0])as old,fitz.open(files[1])as target:
        truth=judge.prepare(old,target,book,phase)
        scores=judge.score_pair(truth,key,book,phase,app)
        prior={};now={}
        for variant,out in form_variants(app):
            prior[out]=slots(key,home,'pf099',truth,target,out,None)
            now[out]=slots(key,folder,app,truth,target,out,scores[variant])
        n=len(truth.before)
    proof=dict(study=signature(here/'form-study.json'),inputs=jobs[key],reference=signature(src),
               before=prior,after=now,n=n,results=scores)
    return put(folder/'scored'/(key+'.json'),proof)
def supervise(name):
    tag,_=register()
    home,folder=locate(name)
    f=folder/'comparison.json'
    results={}
    jobs=read(home/'register.json')['tasks']
    for key in sorted(jobs):
        proof=folder/'scored'/(key+'.json')
        if not proof.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','3350','30000'],check=True,stdout=subprocess.DEVNULL)
            for n in range(2):
                log=folder/'comparison-logs'/('%s-%s.log'%(key,n))
                if log.exists():continue
                log.parent.mkdir(parents=True,exist_ok=True)
                with log.open('xb')as out:
                    p=subprocess.run([sys.executable,'-X','faulthandler',here/'form_survey.py','score',name,key],stdout=out,stderr=subprocess.STDOUT,timeout=720)
                if p.returncode:print('exit',key,p.returncode,flush=True)
                if proof.exists():break
            if not proof.exists():raise RuntimeError('see log for '+key)
            print('checked',len(results)+1,key,flush=True)
        entry=read(proof)
        assert entry['study']==tag and entry['inputs']==jobs[key]
        results[key]=entry
    print(name,len(results),put(f,dict(study=tag,rows=results)))
if __name__=='__main__':
    op=sys.argv[1]
    if op=='lock':print(register()[0])
    elif op=='run':run(sys.argv[2])
    elif op=='score':print(score(*sys.argv[2:]))
    elif op=='check':supervise(sys.argv[2])
    else:raise ValueError(op)
