"""Read the actual UI output twice. Each glyph decision is sealed by the
parent panel. A checkbox confirmation is never an automatic decision.
"""
from run import *
from collections import defaultdict
import ledger_full as ledger,grade
def decorate(r):
    r.update(kind2=r.get('kind2',r['kind']),evidence='',exact=r['result']=='exact',placed=bool(r['pred'])and not r.get('no_geom',False))
    r['mismatch']=r['positive']and r['placed']and not r['exact']
    if r['positive']:assert r['exact']==(r['truth']==r['pred'])
    return r
def read_rows(d,p,spec,targets,ok):
    truth=read(d/'truth.json')
    assert len(truth)==spec['n']
    out={}
    with fitz.open(d/'new.pdf')as doc,fitz.open(d/'old.pdf')as orig:
        cache={};source={}
        for method,label in targets.items():
            rows=[]
            hits,issues=grade.read_export(p/label,doc,cache,truth)if ok else ({},{})
            assert not issues,(method,d.name,issues)
            for key,z in truth.items():
                a=hits.get(key,[])
                pt,body,_=a[0]if a else (None,True,None)
                r=grade.evaluate(method,z,pt,'written'if pt else'held',body=body,failed=not ok,nout=len(a),multiple=len(a)>1)
                literal=False
                if pt and pt[0]>=0 and pt[1]:
                    if z['source']not in source:source[z['source']]=grade.lines(orig[z['source']])
                    literal=grade.compact(grade.at(source[z['source']],z['before']))==grade.compact(grade.at(cache[pt[0]],pt[1]))
                if z['kind']=='double'and pt:r['on_copy_exact']=pt[0]in z['targets']and pt[1]==z['after']
                r.update(id=d.name+'/'+key,pair=d.name,kind=z['kind'],kind2=z.get('stratum',z['kind']),readback=literal,positive=z['page']is not None)
                rows.append(decorate(r))
            out[method]=rows
    return out
def summarize(method,fixture,auto,after,ok):
    assert [x['id']for x in auto]==[x['id']for x in after]
    if not ok:return dict(ok=False,missed=len(auto))
    assert all(x['pred']==y['pred']and x['body']==y['body'] for x,y in zip(auto,after)if x['placed'])
    assert all(x['n']<=1 for x in auto+after)
    a=sum(x['n']for x in auto)
    added=[y for x,y in zip(auto,after)if y['placed']and not x['placed']]
    assert len(added)==fixture['confirmed']and a==fixture['auto']
    assert len(added)<=fixture['actions']*5 and fixture['actions']<=len(added)
    return dict(ok=True,auto=a,checked=len(added),screens=fixture['actions'],
        exact=sum(x['exact']for x in added),near=sum(x['near']for x in added),
        wrong=sum(x['mismatch']for x in added),unsafe=sum(not x['positive']for x in added),
        remaining=sum(y['positive']and not y['placed']for y in after))
def finish(dest,before,tables,sets,logs,proof):
    dest.mkdir(exist_ok=True)
    save(dest/'tables.json',tables);save(dest/'runs.json',logs)
    ledger.dump_details(dest/'results.csv',sets)
    save(dest/'verified.json',dict(plan=sha(before),n=sum(len(v)for _,_,v in sets),complete=True,rows=sha(dest/'results.csv'),
        tables=sha(dest/'tables.json'),runs=sha(dest/'runs.json'),proof=proof,code={k:sha(HERE/k)for k in ['desk_grade.py','grade.py','ledger_full.py']}))
def assess(root,spec):
    method=spec['method']
    pairlog={};groups=defaultdict(lambda:defaultdict(list));effort=defaultdict(Counter)
    for k,x in spec['pairs'].items():
        d=DATA/'pairs'/k;p=root/'outputs'/method/k
        g=k if spec['source']=='branches'else x['split']
        assert sha(d/'truth.json')==x['truth']
        run=read(p/'run.json')
        ok=run['ok'];v=read(p/'interaction.json')if ok else {}
        m=method+'_cards'
        rec=read_rows(d,p,x,{method:'automatic.pdf',m:'raw.pdf'},ok)
        report=summarize(method,v,rec[method],rec[m],ok)
        report['receipt']=sha(p/'run.json')
        pairlog[k]=report
        effort[g].update({i:j for i,j in report.items()if type(j)is int})
        effort[g].update(dict(files=1,failures=int(not ok)))
        for z,rows in rec.items():groups[g][z].extend(rows)
    sets=[];table={}
    for g,by in groups.items():
        table[g]={k:ledger.metric(rows)for k,rows in by.items()}
        table[g]['load']=dict(effort[g])
        sets.extend((g,k,rows)for k,rows in by.items())
        print(g,method,table[g][method]['exact'],table[g][method]['miss'],table[g]['load'],flush=True)
    finish(root/'ledger',root/'before.json',table,sets,pairlog,{'app':spec['app']})
