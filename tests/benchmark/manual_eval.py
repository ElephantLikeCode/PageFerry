"""Grade staged manuals. Run only after a per-volume receipt.
No monitor writes a failing or absent response as a missing annotation.
"""
from manual_trial import *
from collections import defaultdict
import grade as judge
import hypo_score as h
from gold import lines,at,compact
def positions(d,files,t,doc,cache):
    if t!='hypothesis':
        z=judge.grade_one(d,t,doc,cache)
        assert z and z['tool']==t
        return z
    meta=read(d/'lock.json')
    truth=read(d/'truth.json')
    folder=DATA/'outputs'/t/d.name
    rec=read(folder/'run.json')
    payload=read(folder/'positions.json')if rec['ok']else None
    if payload:
        assert payload['inputs']==meta['input_sha256']
        assert payload['n']*2==len(payload['items'])==len(truth)*2
    rows=[]
    with fitz.open(files[0])as old:
        source={}
        for label in ['hypothesis','quote']:
            data={z['id']:z for z in payload['items']if z['method']==label}if payload else {}
            if payload:assert set(data)==set(truth)
            for key,v in truth.items():
                src=pt=None;nogeo=False;flag='run'
                if payload:
                    o=data[key];found=o.get('result')
                    src=h.decode(old,source,o['source'],o['sourceQ'])
                    pt=h.decode(doc,cache,found['index'],o.get('quad'))if found else None
                    flag=o['dropped'];nogeo=bool(found and not pt)
                z=judge.evaluate(label,v,pt,flag,body=False,failed=not payload or flag=='error')
                if nogeo and z['result']!='failed':z['result']='no_geometry'
                z.update(id=d.name+'/'+key,pair=d.name,kind=v['kind'],positive=v['page']is not None,
                   recovered=src==(v['source'],v['before']),readback=False,no_geom=nogeo)
                if v['kind']=='double'and pt:
                    z['on_copy']=pt[0]in v['targets']
                    z['on_copy_exact']=z['on_copy']and pt[1]==v['after']
                rows.append(z)
    return dict(tool=t,rows=rows,pair=d.name,seconds=rec['sec'],issues={},state='ok'if rec['ok']else'failed')
def check(d,t):
    folder=DATA/'outputs'/t/d.name
    rec=read(folder/'run.json')
    lock=read(d/'lock.json')
    assert rec['key']==d.name and rec['tool']==t and rec['input_sha256']==lock['input_sha256']
    assert sha(d/'truth.json')==lock['gold']
    for k,v in rec['out'].items():assert sha(folder/k)==v
    if t=='cloner'and rec['ok']:assert rec['child']=='1.26.7'
    if t=='pf096'and rec['ok']:assert rec['qa']==sha(DATA/'test96.html')
    return sha(folder/'run.json')
def grade(complete=False,blind=False):
    freeze()
    registration=sha(DATA/'registration.json')
    destination=DATA/'scores'
    destination.mkdir(exist_ok=True)
    ready=Counter();todo=Counter()
    for g in groups:
        for d,files,x in available(g):
            n=read(d/'lock.json')['n'];tasks=[]
            for t in tools:
                if (DATA/'outputs'/t/d.name/'run.json').exists():
                    tasks.append(t)
                else:todo[t]+=1
            if not tasks:continue
            with fitz.open(files[1])as target:
                cache={}
                for t in tasks:
                    name=d.name+'-'+t
                    out=destination/(name+'.json')
                    run=check(d,t)
                    if not out.is_file():
                        ans=positions(d,files,t,target,cache)
                        ans.update(registration=registration,receipt=run,grader=sha(Path(__file__)))
                        record(out,ans)
                        if not blind:print(name,ans['state'],{k:v for k,v in ans['issues'].items()if v},flush=True)
                    rec=read(out)
                    assert rec['pair']==d.name and rec['receipt']==run and rec['registration']==registration
                    assert rec['grader']==sha(Path(__file__))
                    labels=['hypothesis','quote']if t=='hypothesis'else judge.outputs(t)
                    assert Counter(z['method']for z in rec['rows'])==Counter({k:n for k in labels})
                    ready[t]+=1
            gc.collect();fitz.TOOLS.store_shrink(96)
    print('readable result sets',dict(ready),'remaining',dict(todo),flush=True)
    if complete:assert not todo and min(ready.values())==74
if __name__=='__main__':grade('complete'in sys.argv,'quiet'in sys.argv)
