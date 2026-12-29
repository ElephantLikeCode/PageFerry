"""Freeze and grade the position-only Hypothesis anchoring experiment.
The instruments cannot read the answer keys, which are only used here for grading.
"""
from run import *
from grade import fp,evaluate,location
from ledger_full import metric,dump_details
import gc
from collections import Counter,defaultdict
from hypo_source import folder,commit
local=DATA/'selector'
local.mkdir(exist_ok=True)
src=Path(__file__).resolve().parent
groups=(['reviews','reviewneg']if DATA.name=='reserve'else['confirm','short','shortneg','reviews','reviewneg','hold'])
def seal():
    before=dict(groups=groups,project=commit,geometry=sha(DATA/'release-test.html'),
        code={n:sha(src/n)for n in ['hypo_adapter.js','hypo_trial.mjs','hypo_score.py','hypo_source.py','grade.py','ledger_full.py']},
        dependency=sha(folder/'verified.json'),inputs={})
    assert before['geometry']=='54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2'
    for g in groups:
        for d,files,sigs in available(g):
            m=read(d/'lock.json')
            assert sha(d/'truth.json')==m['gold'] and m['personal']is False
            before['inputs'][d.name]=dict(split=g,n=m['n'],files=sigs,ref=m['gold'])
    f=local/'before.json'
    if f.exists():assert before==read(f)
    else:
        assert not list(local.glob('*.json'));save(f,before)
    print('public text only',len(before['inputs']),sum(r['n']for r in before['inputs'].values()),sha(f))
def decode(doc,cache,p,q):
    if not q:return None
    assert len(q)%8==0 and 0<=p<len(doc)
    rects=[fitz.Quad([tuple(q[j:j+2]) for j in range(i,i+8,2)]).rect*doc[p].transformation_matrix for i in range(0,len(q),8)]
    return location(None,doc,cache,p,rects)
def grade(partial):
    seal()
    before=read(local/'before.json')
    final={};sets=[];hashes={};used={}
    for g in groups:
        methods=defaultdict(list)
        for d,files,sigs in available(g):
            path=local/(d.name+'.json')
            if not path.exists()and partial:continue
            received=read(path);hashes[d.name]=sha(path)
            refs=read(d/'truth.json')
            assert received['inputs']==sigs and len(refs)==received['n']
            assert sha(d/'truth.json')==before['inputs'][d.name]['ref']
            used[d.name]=dict(size=len(refs),inputs=sigs,reference=before['inputs'][d.name]['ref'])
            a={};b={}
            with fitz.open(files[0])as old,fitz.open(files[1])as new:
                for t in ('hypothesis','quote'):
                    items={z['id']:z for z in received['items']if z['method']==t}
                    assert items.keys()==refs.keys()
                    for k,ref in refs.items():
                        o=items[k]
                        src_=decode(old,a,o['source'],o['sourceQ'])
                        found=o.get('result')
                        loc=decode(new,b,found['index'],o.get('quad'))if found else None
                        flag=o['dropped'];no_geom=bool(found and not loc)
                        result=evaluate(t,ref,loc,flag,body=False,failed=flag=='error')
                        valid=ref['page']is not None
                        result.update(id=d.name+'/'+k,pair=d.name,kind=ref['kind'],kind2=ref['kind'],positive=valid,evidence='selector',
                            recovered=src_==(ref['source'],ref['before']),readback=False,placed=bool(loc),mismatch=valid and bool(loc)and result['result']!='exact',
                            exact=result['result']=='exact',no_geom=no_geom)
                        if no_geom:result['result']='no_geometry'
                        if ref['kind']=='unknown':
                            result['truth']='unverified'
                            if result['result']=='unsafe':result['result']='placed_unknown'
                        methods[t].append(result)
            gc.collect();fitz.TOOLS.store_shrink(94)
        table={}
        for method,rows in methods.items():
            z=metric(rows)
            z['inputExact']=sum(bool(v['recovered'])for v in rows)
            z['inputMiss']=sum(v['status']in ('inputMap','bounds','noText')for v in rows)
            z['dropReason']=dict(Counter(r['status']for r in rows if r['status']))
            if g=='reviews':
                z.update(unknown=z.pop('negative')['unknown'],unverified=z.pop('unsafe').get('unknown',0),unknownDetails=z.pop('negativeDetail'))
            assert sum(z[k]for k in ('exact','miss','defer','fail','noGeom'))==z['n']
            sets.append((g,method,rows))
            table[method]=z
            print(g,method,z['total'],z['inputExact'],z['exact'],z['miss'],z['defer'],z['fail'],z['noGeom'],z.get('unsafe',z.get('unverified')),flush=True)
        if table:final[g]=dict(results=table,info=dict(base='hypothesis',n=table['hypothesis']['total'],positive=table['hypothesis']['n']))
    dest=local/('partial'if partial else 'final')
    dest.mkdir(exist_ok=True)
    for k,x in [('tables',final),('records',hashes),('public-inputs',used)]:save(dest/(k+'.json'),x)
    dump_details(dest/'results.csv',sets)
if __name__=='__main__':
    if '--score'in sys.argv:grade('--partial'in sys.argv)
    else:seal()
