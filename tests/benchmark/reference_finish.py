"""Finish the registered reference collection without touching the tools.
The original assertion for the *set of table names* omitted location-only
first-choice rows for the Zotero engines. The registered collector keeps
them. Retain those results as the other studies do. None of the per-case
grading, population, pairing or comparison functions change.
"""
from reference_collect import *
def summarize(partial=False):
    f=D/'registration.json'
    base=read(f)
    assert base['registered']==sha(D/'inputs.json')
    for k,v in base['apps'].items():assert sha(D/k)==v
    g='reviews';data=base['apps']
    methods,about,idx=collect(g,data,partial,True)
    assert {k:v['lock']for k,v in idx.items()}==base['books']
    dest=D/('preview'if partial else'ledger');dest.mkdir(exist_ok=True)
    cmp=about['base'];table={};sets=[];files={}
    if not partial:
        assert not about['incomplete']and cmp=='pf078'
        import grade
        assert set(methods)=={m for c in required(g)for m in grade.outputs(c)if not(m.startswith('pf')and m.endswith('_top'))}
    for name,rows in methods.items():
        tot=metric(rows)
        detail=tot.pop('negativeDetail',{})
        unknown=tot.pop('negative',{});written=tot.pop('unsafe',{})
        assert not (set(written)|set(unknown))-{'unknown'}
        tot.update(unknown=unknown.get('unknown',0),unverified=written.get('unknown',0),unknownDetails=detail)
        assert tot['unknown']+tot['n']==len(rows)
        for row in rows:
            if row['kind']=='unknown':
                row['truth']='unverified'
                if row['result']=='unsafe':row['result']='placed_unknown'
        if name!=cmp:tot['comparison']=paired(methods[cmp],rows)
        sets.append((g,name,rows));table[name]=tot
        print(name,*(tot[k]for k in ['n','exact','miss','defer','fail','noGeom','unknown','unverified','withNote']),flush=True)
    for item in required(g):
        for key in idx:
            p=D/'outputs'/item/key/'run.json';q=D/'scores'/(key+'-'+item+'.json')
            if partial and not q.exists():continue
            files[item+'/'+key]=dict(run=sha(p),score=sha(q))
    write(dest/'tables.json',{g:dict(results=table,info=about)})
    write(dest/'public-inputs.json',idx)
    dump_details(dest/'results.csv',sets)
    write(dest/'verified.json',dict(complete=not partial,seal=sha(f),tables=sha(dest/'tables.json'),rows=sha(dest/'results.csv'),
          scores=files,locks=sha(dest/'public-inputs.json')))
if __name__=='__main__':summarize('--partial'in sys.argv)
