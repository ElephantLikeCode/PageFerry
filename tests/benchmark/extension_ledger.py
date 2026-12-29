"""Read the separate confirmation set only and compare registered runs.
Keep known reference ranges and unsuccessful runs in the denominator.
Bootstrap differences using documents as independent sampling units.
"""
from ledger_full import *
import extension_freeze as registration
import extension_rows as v
def inspect(partial=False):
    registration.freeze()
    plan=read(D/'registration.json')
    g='hold'
    builds=plan['apps']
    modes,summary,inputs=v.collect(g,builds,partial,True)
    assert set(inputs)==set(plan['books'])
    assert summary['n']==summary['positive']
    out=D/('partial'if partial else'ledger')
    out.mkdir(exist_ok=True)
    base=summary['base']='pf083'
    snapshot={}
    for engine in plan['tools']:
        for name in inputs:
            p=D/'scores'/(name+'-'+engine+'.json')
            if not p.exists()and partial:continue
            snapshot[name+'/'+engine]=dict(score=sha(p),run=sha(D/'outputs'/engine/name/'run.json'))
    metrics={name:metric(rows)for name,rows in modes.items()}
    sets=[(g,name,rows)for name,rows in modes.items()]
    selectors=D/'selector'/'final'
    checks={};decoded={}
    if (selectors/'tables.json').is_file()or not partial:
        records=read(selectors/'records.json')
        assert set(records)==set(inputs)
        for key,val in records.items():
            assert sha(D/'selector'/(key+'.json'))==val
        for f in ['tables.json','public-inputs.json','records.json','results.csv']:checks[f]=sha(selectors/f)
        stats=read(selectors/'tables.json')[g]['results']
        if base in modes:
            refs={r['id']:r for r in modes[base]}
            from collections import defaultdict
            decoded=defaultdict(list)
            with (selectors/'results.csv').open('r',encoding='utf8',newline='')as file:
                for row in csv.DictReader(file):
                    m=row['method'];i=row['id'];src=refs[i]
                    assert row['truth']==src['truth']and row['group']==g
                    decoded[m].append(dict(id=i,positive=True,truth=src['truth'],pair=src['pair'],exact=bool(int(row['exact'])),
                        placed=bool(row['prediction']),result=row['outcome']))
            assert set(decoded)==set(plan['selection'])==set(stats)
            for name,rows in decoded.items():
                assert len(rows)==len(refs)and {z['id'] for z in rows}==set(refs)
                assert sum(z['exact']for z in rows)==stats[name]['exact']
                assert sum(z['placed']for z in rows)==stats[name]['exact']+stats[name]['miss']
                metrics[name]=stats[name]
    else:decoded={}
    if base not in modes:
        assert partial
        print('awaiting output for primary app');return
    contrasts={};rows_by_method={**modes,**decoded}
    for name,rows in rows_by_method.items():
        if name==base:continue
        metrics[name]['comparison']=paired(modes[base],rows)
        assert metrics[name]['comparison']['n']==summary['positive']
    for candidate in ['pf058','pf082','pf083','pf083_all']:
        if candidate in modes:contrasts[candidate]={k:paired(modes[candidate],rows)for k,rows in rows_by_method.items()if k!=candidate}
    for name,vv in metrics.items():
        print(name,*[vv[k]for k in ('n','exact','miss','fail','defer','noGeom')],vv.get('comparison',{}).get('ci',''))
    # The raw selector rows keep their original, separately signed ledger.
    pack={g:dict(info=summary,results={k:metrics[k]for k in modes},cuts=cuts(g,modes))}
    assert len(sets)==len({a for _,a,_ in sets})
    proof=dict(plan=sha(D/'registration.json'),script=sha(Path(__file__)),collector=sha(Path(v.__file__)),scores=snapshot,
        selector=checks,verified=True,complete=not partial)
    write(out/'tables.json',pack)
    write(out/'contrasts.json',contrasts)
    write(out/'public-inputs.json',inputs)
    dump_details(out/'results.csv',sets)
    proof.update(n=sum(len(t)for _,_,t in sets),tables=sha(out/'tables.json'),
                 rows=sha(out/'results.csv'),contrasts=sha(out/'contrasts.json'),locks=sha(out/'public-inputs.json'))
    write(out/'verified.json',proof)
    print(len(inputs),len(snapshot),sum(len(t)for _,_,t in sets),len(metrics),flush=True)
if __name__=='__main__':inspect('--partial'in sys.argv)
