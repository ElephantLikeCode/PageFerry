"""Post-hoc equal-review ceiling, 40-paper confirmation files.
Only public inputs. All outputs separated from the original study."""
import bind_trial as comparison
from bind_trial import permitted as indexed
from run import DATA,sha,save,read,HERE
import os,sys,csv,subprocess,time
from pathlib import Path
from collections import Counter
from urllib.error import HTTPError
os.environ['PF_GROUP']='hold'
import ideal,gamma_local
from grade import read_export,evaluate
import fitz
assert DATA==ideal.DATA and ideal.group=='hold' and ideal.available is indexed
assert gamma_local.SERVER=='http://127.0.0.1:19041'
assert DATA==HERE/'bind40'and not DATA.is_symlink()
root=ideal.root=HERE/'review40'
root.mkdir(exist_ok=True)
tools=['pf099','gamma']
def trial():
    assert sha(DATA/'registration.json')=='78070ab0d42021413534e7a6f9418dfc540af87df50df0de1027a8d817c56195'
    reg=read(DATA/'registration.json')
    qa=reg['bindings']['pf099']
    assert qa=='test99.html' and reg['apps'][qa]==sha(DATA/qa)
    before=dict(inputs={},code={},test=sha(DATA/qa),cohort=sha(DATA/'registration.json'),study='after automatic comparisons')
    for f in ['review40.md','review40.py','review40.mjs','ideal.py','perfect_parts.js','grade.py','bind_trial.py']:
        before['code'][f]=sha(HERE/f)
    for d,files,hashes in indexed('hold'):
        lock=read(d/'lock.json')
        assert lock['personal']is False and reg['books'][d.name]==sha(d/'lock.json')
        assert sha(d/'truth.json')==lock['gold']
        entry=before['inputs'][d.name]={'truth':lock['gold'],'n':lock['n']}
        for tool in tools:
            f=DATA/'scores'/(d.name+'-'+tool+'.json')
            assert read(f)['state']=='ok'
            original=DATA/'outputs'/tool/d.name
            run=read(original/'run.json')
            assert run['ok']and run['input_sha256']==hashes
            assert all(sha(original/k)==v for k,v in run['out'].items())
            entry[tool]=[sha(f),sha(original/'run.json')]
    target=root/'study.json'
    if target.exists():assert read(target)==before
    else:
        assert not list(root.glob('*/*/*.pdf'))
        save(target,before)
    print('paired review',len(before['inputs']),sum(r['n']for r in before['inputs'].values()),sha(target),flush=True)
def correct(tool):
    assert tool in tools

    # One local guest per input, identical settings. Stop on rate control.
    # The replacement and initial suggestions must reproduce the original
    # scores for every single mark before any corrections are allowed.
    ledger=root/(tool+'-history.json')
    attempts=read(ledger)if ledger.exists()else{}
    for d,files,sigs in indexed('hold'):
        code=d.name
        case=root/tool/code
        record=attempts.setdefault(code,dict(status=[],ok=False))
        if record['ok']:
            assert all(sha(case/f)==v for f,v in record['output'].items())
            continue
        assert record.get('retryAt',0)<=time.time()
        subprocess.run([sys.executable,HERE/'ramcheck.py','3900' if tool=='pf099'else'3700','32500'],check=True,stdout=subprocess.DEVNULL)
        ideal.available=lambda g:indexed(g,code)
        assert not (case/'all.pdf').exists()
        try:
            ideal.review(tool)
            if tool=='pf099':
                subprocess.run(['node',HERE/'review40.mjs',code],check=True,timeout=530)
            with fitz.open(files[1])as view:
                key=read(d/'truth.json')
                records=read(DATA/'scores'/(code+'-'+tool+'.json'))['rows']
                for mode in ('suggested','raw'):
                    data={r['id'].split('/')[1]:r for r in records if r['method']==(tool+'_all'if mode=='suggested'else tool)}
                    assert set(data)==set(key)
                    at=case/(mode+'.pdf')
                    actual,probs=read_export(at,view,{},key) if at.exists()else ({},{})
                    assert not probs and set(actual)<=set(key)
                    for k,ref in key.items():
                        pts=actual.get(k,[])
                        got=evaluate('repeat',ref,pts[0][0] if pts else None,'',multiple=len(pts)>1)
                        assert got['pred']==data[k]['pred']and got['result']==data[k]['result'],(code,mode,k)
                        if pts:assert bool(pts[0][1])==bool(data[k]['body'])
        except HTTPError as e:
            record['status'].append(e.code)
            if e.code in (403,429):record['retryAt']=int(time.time()+float(e.headers.get('Retry-After')or 3600)+1)
            save(ledger,attempts)
            raise
        except Exception as e:
            record['status'].append(type(e).__name__);save(ledger,attempts);raise
        assert sigs==[sha(f)for f in files]
        record['ok']=True
        record['output']={f.name:sha(f)for f in case.glob('*.pdf')}
        assert {'flagged.pdf','all.pdf'}<=set(record['output'])
        print(tool,code,'faithful',flush=True)
        save(ledger,attempts)
    ideal.available=indexed

def summarize():
    shots={};checks={};allrows=[]
    for tool in tools:
        ideal.score(tool)
        stats=read(root/(tool+'.json'))
        wave=Counter()
        primary=tool if tool!='gamma'else 'gamma_plain'
        for d,files,sigs in indexed('hold'):
            rec=read(DATA/'scores'/(d.name+'-'+tool+'.json'))
            key=read(d/'truth.json')
            dest=root/tool/d.name
            mode={m:{a['id'].split('/')[1]:a for a in rec['rows']if a['method']==m}for m in [primary,tool+'_all']}
            assert all(set(r)==set(key)for r in mode.values())
            checks[d.name+'/'+tool]={}
            with fitz.open(files[1])as view:
                later={}
                for label in ('flagged','all'):
                    file=dest/(label+'.pdf')
                    checks[d.name+'/'+tool][label]=sha(file)
                    pts,more=read_export(file,view,{},key)
                    assert not more and not set(pts)-set(key)
                    later[label]=pts
                for k,ref in key.items():
                    a=mode[primary][k];b=mode[tool+'_all'][k]
                    inspect=int(not a['pred'])
                    revise=int(b['result']!='exact')
                    t=dict(id=d.name+'/'+k,method=tool,inspect=inspect,replace=revise,automatic=int(a['result']=='exact'))
                    wave['total']+=1;wave['fix']+=revise;wave['flagged']+=inspect;wave['flagged_fix']+=inspect*revise
                    for label in later:
                        v=later[label].get(k,[])
                        out=evaluate(label,ref,v[0][0]if v else None,'',multiple=len(v)>1)
                        if label=='flagged'and not inspect:assert out['pred']==a['pred']
                        state='exact'if out['result']=='exact'and v[0][1]else'off'if v else'missing'
                        wave[label+'_'+state]+=1
                        t[label]=state
                    allrows.append(t)
        assert Counter(stats)==wave
        shots[tool]=stats
    with (root/'corrections.csv').open('w',encoding='utf8',newline='')as stream:
        writer=csv.DictWriter(stream,fieldnames=list(allrows[0]),lineterminator='\n')
        writer.writeheader();writer.writerows(allrows)
    save(root/'receipt.json',dict(study=sha(root/'study.json'),measure=sha(root/'corrections.csv'),files=checks,stats=shots))
if __name__=='__main__':
    trial()
    if sys.argv[1]=='register':pass
    elif sys.argv[1]in tools:correct(sys.argv[1])
    elif sys.argv[1]=='score':summarize()
    else:raise ValueError('choose pf099, gamma, score')
