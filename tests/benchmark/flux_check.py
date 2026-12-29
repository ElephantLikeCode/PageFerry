"""Post-hoc FluxReader comparison. Original quote code, page-local use,
and a second, privileged page-only hint. All claims are locator-only.
This script never uses private files. Run with PF_LAB set to bind40.
"""
from pathlib import Path
import os,sys,hashlib,csv,io,subprocess,json,gc,fitz
import bind_trial as primary
from run import DATA,HERE,sha,read
from hypo_score import decode
from grade import evaluate
from collections import Counter
assert DATA==HERE/'bind40'
work=HERE/'flux-check'
modules=Path(os.environ.get('PF_HYPOTHESIS','local/round05/hypothesis-baseline')).resolve()
revision='0bd56fdbf00bc4790b8ec2c5848ca11bcac893f3'
def pin(p,v):
    s=v if isinstance(v,bytes)else(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
    assert p.resolve().is_relative_to(work.resolve())and not p.is_symlink()
    p.parent.mkdir(parents=True,exist_ok=True)
    if not p.exists():
        with p.open('xb')as f:f.write(s)
    assert p.read_bytes()==s
    return sha(p)
def source():
    names={'fluxreader.ts':('src/lib/references/annotations.ts','3ab4bc61ce941cb1afadadff4d38d1b84dac4743'),
           'LICENSE-flux':('LICENSE','eb695ff9e64b1f4445cd08870b6fd94b24e44a41')}
    for k,(rel,ident)in names.items():
        p=modules/k
        if '--fetch'in sys.argv and not p.exists():
            import urllib.request
            url='https://raw.githubusercontent.com/fluxsci/flux/'+revision+'/'+rel
            with urllib.request.urlopen(url,timeout=50)as response:b=response.read(11000)
        else:b=p.read_bytes()
        assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\x00'+b).hexdigest()==ident
        if not p.exists():p.write_bytes(b)
    core=modules/'node_modules/approx-string-match'
    assert read(core/'package.json')['version']=='2.0.0'
    return {f.relative_to(modules).as_posix():sha(f)for f in sorted([modules/f for f in names]+[f for f in core.rglob('*')if f.is_file()])}
def lock():
    assert sha(DATA/'selector/before.json')=='c9ba04031219d69a227603371b252470907a32e4b6b0b0822f595046b788fe59'
    plan=read(DATA/'selector/before.json')
    inp={}
    for d,files,sigs in primary.permitted('hold'):
        y=read(d/'truth.json')
        old=plan['inputs'][d.name]
        assert sigs==old['files']and sha(d/'truth.json')==old['ref']and old['n']==len(y)
        index={k:v['page']for k,v in y.items()}
        assert all(type(x)is int and x>=0 for x in index.values())
        inp[d.name]=dict(**old,map=pin(work/'hints'/(d.name+'.json'),index))
    assert len(inp)==40 and sum(t['n']for t in inp.values())==941
    files='flux-plan.md flux_view.js flux_local.mjs flux_check.py hypo_score.py bind_trial.py grade.py'.split()
    caller={k:sha(HERE/k)for k in files}
    header=dict(caller=caller,module=source(),revision=revision,qa=plan['geometry'],inputs=inp,
       parent=sha(DATA/'selector/before.json'),previous=sha(DATA/'ledger/results.csv'))
    if not(work/'locked.json').exists():assert not list(work.glob('ar*.json'))
    pin(work/'locked.json',header)
    print('locked',sha(work/'locked.json'),flush=True)
    return header
def score():
    heads=lock();rows=[];seen={};sessions={}
    for d,files,sigs in primary.permitted('hold'):
        src=d.name
        gold=read(d/'truth.json')
        f=work/(src+'.json');run=read(f);sessions[src]=sha(f)
        assert run['inputs']==sigs and len(run['items'])==len(gold)*2
        with fitz.open(files[0])as a,fitz.open(files[1])as b:
            old={};new={}
            for obs in run['items']:
                method=obs['method'];k=obs['id'];uid=d.name+'/'+k;key=gold[k]
                assert method in ('stored','guided')and (method,uid)not in seen
                orig=decode(a,old,obs['source'],obs['sourceQ'])
                found=obs['result'];loc=decode(b,new,found['index'],obs.get('quad')) if found else None
                if found:assert found['index']==key['page'if method=='guided'else'source']
                why=obs['dropped']
                res=evaluate(method,key,loc,why,body=False,failed=why=='error')
                item=dict(id=uid,method=method,moved=int(key['source']!=key['page']),source=int(orig==(key['source'],key['before'])),
                  exact=int(res['result']=='exact'),outcome=res['result'],prediction=res['pred'],truth=res['truth'],issue=why,placed=int(bool(loc)))
                if not item['moved']and method=='guided':
                    assert item=={**seen[('stored',uid)],'method':'guided'}
                seen[method,uid]=item;rows.append(item)
        gc.collect();fitz.TOOLS.store_shrink(80)
    out=io.StringIO(newline='')
    w=csv.DictWriter(out,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
    assert len(rows)==1882
    tally=pin(work/'rows.csv',out.getvalue().encode())
    pin(work/'proof.json',dict(plan=sha(work/'locked.json'),data=tally,runs=sessions))
    for method in ['stored','guided']:
        for m in [0,1]:
            x=[t for t in rows if t['method']==method and t['moved']==m]
            print(method,m,len(x),sum(t['source']for t in x),Counter(t['outcome']for t in x),Counter(t['issue']for t in x))
if __name__=='__main__':
    if sys.argv[1]=='score':score()
    else:lock()
