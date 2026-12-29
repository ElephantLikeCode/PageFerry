"""Read-only comparison of Gamma's strict profile in isolation.
Both automatic modes and the first-proposal modes for the identical inputs.
Unknown revisions never enter either the accuracy or the safety count.
"""
from ledger_full import *
import gamma_limit as s,grade
if D.name=='final50':
    from final50_gate import indexed
    s.available=indexed
def reconcile():
    pin=s.lock()
    root=s.root
    labels=grade.outputs('gamma')
    methods={k:k.replace('gamma','strict') for k in labels}
    plan={'settings':pin['settings'],'registered':sha(root/'before.json'),'runs':{}}
    tables={};sets=[];inputs={}
    for g in pin['groups']:
        entries=defaultdict(list);traces=Counter();observed=0
        for name,paper in pin['inputs'].items():
            if paper['group']!=g:continue
            d=D/'pairs'/name
            meta=read(d/'lock.json');bridge=read(d/'truth.json')
            assert len(bridge)==paper['n']and meta['gold']==sha(d/'truth.json')
            inputs[name]=dict(lock=paper['receipt'],truth=meta['gold'],source=paper['inputs'][0],target=paper['inputs'][1],size=paper['n'])
            observed+=1
            receipt=root/'outputs'/'gamma'/name/'run.json'
            rec=read(receipt)
            assert rec['input_sha256']==paper['inputs']and rec['settings']==pin['settings']
            for k,v in rec['out'].items():assert sha(receipt.parent/k)==v
            path=root/'scores'/(name+'-gamma.json')
            plan['runs'][name]=dict(run=sha(receipt),score=sha(path))
            data=read(path)
            assert data['pair']==name and len(data['rows'])==3*paper['n']
            traces['ok']+=bool(rec['ok'])
            traces['server']+=bool(rec['attempts'][-1].get('evidence'))
            traces['retries']+=len(rec['attempts'])-1
            for x in data['rows']:
                k=x['id'].split('/')[1];y=bridge[k]
                assert x['pair']==name and x['id']==name+'/'+k and x['kind']==y['kind']
                assert x['positive']==(y.get('page')is not None)
                x['method']=methods[x['method']]
                x['exact']=x['result']=='exact';x['placed']=bool(x['pred'])
                x['mismatch']=x['positive']and x['placed']and not x['exact']
                if x['positive']:assert x['exact']==(x['truth']==x['pred'])
                x['kind2']=y.get('stratum',x['kind']);x['evidence']='strict'
                entries[x['method']].append(x)
        assert observed and set(entries)==set(methods.values())
        n=sum(x['n']for x in pin['inputs'].values()if x['group']==g)
        stats={}
        for label,rows in entries.items():
            assert len(rows)==len(set(x['id']for x in rows))==n
            tot=metric(rows)
            if g=='reviews':
                total=tot.pop('negative',{});extra=tot.pop('unsafe',{})
                assert set(total)|set(extra)<={'unknown'}
                tot.update(unknown=total.get('unknown',0),unverified=extra.get('unknown',0),unknownDetails=tot.pop('negativeDetail',{}))
                for x in rows:
                    if not x['positive']:
                        x['truth']='unverified'
                        if x['result']=='unsafe':x['result']='placed_unknown'
            stats[label]=tot
            sets.append((g,label,rows))
            print(g,label,tot['n'],tot['exact'],tot['miss'],tot['defer'],tot['fail'],tot.get('unsafe',tot.get('unverified')),dict(traces))
        tables[g]=dict(info=dict(n=n,positive=tot['n'],pairs=observed,profile=dict(traces)),results=stats)
    out=root/'ledger';out.mkdir(exist_ok=True)
    write(out/'tables.json',tables)
    write(out/'public-inputs.json',inputs)
    write(out/'verified.json',plan)
    dump_details(out/'results.csv',sets)
if __name__=='__main__':reconcile()
