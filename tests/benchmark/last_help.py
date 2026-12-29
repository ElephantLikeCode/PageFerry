"""Post-hoc equal-review ceiling. Use only the frozen public 42-paper batch.
The ordinary outputs of both applications must already have been collected.
No time model or annotation content. A perfect user can supply reference
coordinates. Counts below describe decisions, never mouse clicks.
"""
import final50_gate
from run import DATA,sha,save,read,HERE
import os,sys,csv,subprocess,time
from pathlib import Path
from collections import Counter
from urllib.error import HTTPError
os.environ['PF_GROUP']='hold'
import ideal,gamma_local
from grade import read_export,evaluate
import fitz
assert DATA==ideal.DATA and ideal.group=='hold' and ideal.available is final50_gate.indexed
assert gamma_local.SERVER=='http://127.0.0.1:19041'
root=ideal.root
root.mkdir(exist_ok=True)
tools=['pf066','gamma']
def trial():
    reg=read(DATA/'registration.json')
    qa=reg['bindings']['pf066']
    assert qa=='test66.html' and reg['apps'][qa]==sha(DATA/qa)
    before=dict(inputs={},code={},test=sha(DATA/qa),cohort=sha(DATA/'registration.json'),study='after automatic comparisons')
    for f in ['last_help.py','last_help.mjs','ideal.py','perfect_parts.js','grade.py','final50_gate.py']:
        before['code'][f]=sha(HERE/f)
    for d,files,hashes in final50_gate.indexed('hold'):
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
    if tool=='pf066':
        ideal.review(tool)
        return
    # One local guest per input, identical settings. Stop on rate control.
    # The replacement and initial suggestions must reproduce the original
    # scores for every single mark before any corrections are allowed.
    ledger=root/'response.json'
    attempts=read(ledger)if ledger.exists()else{}
    for d,files,sigs in final50_gate.indexed('hold'):
        code=d.name
        case=root/tool/code
        record=attempts.setdefault(code,dict(status=[],ok=False))
        if record['ok']:
            assert all(sha(case/f)==v for f,v in record['output'].items())
            continue
        assert record.get('retryAt',0)<=time.time()
        subprocess.run([sys.executable,HERE/'ramcheck.py','3560','9000'],check=True,stdout=subprocess.DEVNULL)
        ideal.available=lambda g:final50_gate.indexed(g,code)
        assert not (case/'all.pdf').exists()
        try:
            ideal.review('gamma')
        except HTTPError as e:
            record['status'].append(e.code)
            if e.code in (403,429):record['retryAt']=int(time.time()+float(e.headers.get('Retry-After')or 3600)+1)
            save(ledger,attempts)
            raise
        assert sigs==[sha(f)for f in files]
        record['ok']=True
        record['output']={f:sha(case/f)for f in ('suggested.pdf','flagged.pdf','all.pdf')}
        save(ledger,attempts)
    ideal.available=final50_gate.indexed

def summarize():
    shots={};checks={};allrows=[]
    for tool in tools:
        ideal.score(tool)
        stats=read(root/(tool+'.json'))
        wave=Counter()
        primary=tool if tool!='gamma'else 'gamma_plain'
        for d,files,sigs in final50_gate.indexed('hold'):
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
    if sys.argv[1]in tools:correct(sys.argv[1])
    elif sys.argv[1]=='score':summarize()
    else:raise ValueError('choose pf066, gamma, score')
