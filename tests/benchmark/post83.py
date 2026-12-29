"""Exploratory rerun on public CTeX inputs. Leaves the registered paper
results, inputs, prediction files, and secondary audit unchanged.
"""
from run import *
import grade,shutil,window_check
import shelf_collect as adapter
from ledger_full import metric,dump_details,paired,write
base=DATA/'post83'
base.mkdir(exist_ok=True)
assert DATA.name=='hanbook'and DATA.parent==Path(os.environ.get('PF_FIRST','local/round05')).resolve()
pinned=read(DATA/'registration.json')
sigs=read(DATA/'window-audit/sealed.json')
expected={'pf078':'test78.html','pf082':'test82.html','pf083':'test83.html'}
def register():
    checks={}
    for t,file in expected.items():
        p=DATA/file
        if not p.is_file():shutil.copyfile(DATA.parent/file,p)
        checks[file]=sha(p)
        assert checks[file]==read(DATA.parent/('build'+t[-2:]+'.json'))['test']
    assert {d.name:sha(d/'lock.json')for d,_,_ in available('reviews')}==pinned['books']
    assert sigs['items']==sha(DATA/'window-audit/labels.json')
    chosen=dict(source=sha(DATA/'registration.json'),independent=sha(DATA/'window-audit/sealed.json'),
        code={k:sha(HERE/k)for k in ['post83.py','run.py','match.mjs','grade.py','window_check.py','shelf_collect.py','ledger_full.py']},
        apps=checks,bindings=expected,books=pinned['books'])
    f=base/'before.json'
    if f.is_file():assert chosen==read(f)
    else:
        for t in ('pf082','pf083'):assert not list((DATA/'outputs'/t).glob('*/run.json'))
        write(f,chosen)
    return chosen
def measure(t):
    assert t in ['pf082','pf083']
    os.environ['PF_TEST']=str(DATA/expected[t])
    for d,_,_ in available('reviews'):
        f=DATA/'outputs'/t/d.name/'run.json'
        if not f.exists():
            subprocess.run([sys.executable,HERE/'ramcheck.py','3700','25000'],check=True,stdout=subprocess.DEVNULL)
            run([t],'reviews',d.name)
    rows=grade.collect('reviews',[t],True)
    assert len(rows)==3*sum(read(d/'lock.json')['n']for d,_,_ in available('reviews'))
    grade.brief(rows)
def report(plan):
    g='reviews'
    adapter.required=lambda split:list(expected)
    entries,about,controls=adapter.collect(g,plan['apps'],False,True)
    assert set(entries)=={y+x for y in expected for x in ('','_all')}
    assert {k:v['lock']for k,v in controls.items()}==plan['books']
    files={};sets=[];tables={}
    sources={}
    for t in expected:
        for d,_,_ in available('reviews'):
            rec=DATA/'outputs'/t/d.name
            files[t+'/'+d.name]=dict(run=sha(rec/'run.json'),score=sha(DATA/'scores'/(d.name+'-'+t+'.json')))
            if t=='pf083'and read(rec/'run.json')['ok']:
                sources.update({d.name+'/'+x['note']:x['reason']for x in read(rec/'positions.json')})
    for name,rows in entries.items():
        tot=metric(rows)
        detail=tot.pop('negativeDetail',{})
        unk=tot.pop('negative',{});writes=tot.pop('unsafe',{})
        assert not (set(writes)|set(unk))-{'unknown'}
        tot.update(unknown=unk.get('unknown',0),unverified=writes.get('unknown',0),unknownDetails=detail)
        assert tot['unknown']+tot['n']==len(rows)
        if name!='pf083':tot['comparison']=paired(entries['pf083'],rows)
        for x in rows:
            if x['kind']=='unknown':
                x['truth']='unverified'
                if x['result']=='unsafe':x['result']='placed_unknown'
        sets.append((g,name,rows));tables[name]=tot
        print(name,*(tot[k]for k in ['n','exact','miss','defer','fail','noGeom','unknown','unverified']),flush=True)
    prev={x['id']:x for x in entries['pf082']}
    delta=Counter()
    for x in entries['pf083']:
        ref=prev[x['id']]
        if x['pred']==ref['pred']and x['result']==ref['result']:continue
        key=x['id']
        cause='printed'if sources.get(key)=='printed_title'else'other'
        delta[(cause,ref['result'],x['result'],x['kind2'])]+=1
    changes=[dict(why=a,original=b,result=c,kind=d,n=n)for (a,b,c,d),n in sorted(delta.items())]
    write(base/'tables.json',{g:dict(results=tables,info=about)})
    dump_details(base/'results.csv',sets)
    labels=read(DATA/'window-audit/labels.json')
    results=window_check.compute(labels,[base/'results.csv'])
    write(base/'secondary.json',dict(secondary=results,changes=changes))
    write(base/'verified.json',dict(complete=True,seal=sha(base/'before.json'),tables=sha(base/'tables.json'),
        rows=sha(base/'results.csv'),scores=files,secondary=sha(base/'secondary.json')))
    print(changes,results['pf083'])
if __name__=='__main__':
    book=register()
    for cmd in sys.argv[1:]:
        if cmd=='report':report(book)
        else:measure(cmd)
