"""Use the existing measures, including the score of a failure and
the distinction between an unverified location and a known error."""
from ledger_full import *
def collect(g,main,partial,verify=False):
    f=D/('pdfanno-'+g+'.json')
    textmode=read(f)if f.exists()else{}
    water=Counter(); meta=Counter(); cause=Counter()
    paired={};methods=defaultdict(list);issues={};docs={};bodies={}
    missing=Counter(); checksums={}
    nr=0
    for p in records(g):
        a=read(p);code=p.parent.name
        assert a['personal']is False and a['split']==g
        assert all(c.isalnum()or c=='_'for c in code)
        water.update(a.get('reject',{}));meta.update(a.get('strata',{}))
        nr+=1
        if not a['n']:continue
        docs[code]=a['n']
        truth_path=p.parent/'truth.json'
        assert sha(truth_path)==a['gold']
        key=read(truth_path)
        if verify:
            assert [sha(p.parent/s)for s in ('old.pdf','new.pdf')]==a['input_sha256']
        checksums[code]=dict(lock=sha(p),truth=a['gold'],source=a['input_sha256'][0],target=a['input_sha256'][1],size=a['n'])
        for k,w in key.items():
            y=code+'/'+k
            assert y not in paired
            paired[y]=w
        for e in required(g):
            f=D/'scores'/(code+'-'+e+'.json')
            if not f.is_file():
                missing[e]+=1
                if not partial:raise FileNotFoundError(f)
                continue
            data=read(f);out=D/'outputs'/e/code
            run=read(out/'run.json')
            assert data['pair']==code and run['input_sha256']==a['input_sha256']
            if e.startswith('pf')and run['ok']:
                expected={'pf058':'release-test.html','pf062':'test62.html','pf063':'test63.html','pf065':'test65.html','pf066':'test66.html','pf068':'test68.html','pf078':'test78.html'}[e]
                assert run['qa']==main[expected],(code,e,run.get('qa'))
            if verify:
                for name,sig in run.get('out',{}).items():assert sha(out/name)==sig,(e,code,name)
            problems={k:v for k,v in data['issues'].items()if v}
            if problems:issues[e+'/'+code]=problems
            if not run['ok']:cause[e+'/'+str(run.get('error','failed'))]+=1
            for z in data['rows']:
                m=z['method'];item=z['id']
                assert item.startswith(code+'/')and item in paired and z['split']==g
                if m.startswith('pf')and m.endswith('_top'):continue
                if g=='forms'and m.startswith('pf')and m not in ['pf04'] and '_xfdf'not in m:continue
                z=z.copy()
                y=paired[item]
                assert z['kind']==y['kind']and z['positive']==(y['page']is not None)
                if m.startswith('pdfanno') and z['pred']:
                    if not partial:assert item in textmode
                    z.update(textmode.get(item,{}))
                z['kind2']=y.get('stratum',z['kind'])
                z['evidence']=('_'.join(y.get('witness',[])))
                z['exact']=z['result']=='exact'
                z['placed']=bool(z['pred'])and not z.get('no_geom',False)
                z['mismatch']=z['positive'] and z['placed']and not z['exact']
                if z['positive']:assert z['exact']==(z['truth']==z['pred']),(g,m,item)
                assert not z['exact']or(z['placed'] and z['near'])
                methods[m].append(z)
    total=sum(docs.values())
    assert len(paired)==total
    for m,rows in list(methods.items()):
        if partial and len(rows)<total:
            del methods[m];continue
        assert len(rows)==total and set(x['id']for x in rows)==set(paired),(g,m,len(rows),total)
    if not partial:assert not missing and methods
    base='pf058_xfdf'if g=='forms'else'pf078'
    if base not in methods and partial:base=next(iter(methods),None)
    if base:
        refs={x['id']:x['truth']for x in methods[base]}
        assert all(refs[x['id']]==x['truth']for rows in methods.values()for x in rows)
    return methods,dict(n=total,positive=sum(z['page']is not None for z in paired.values()),books=nr,
        active=len(docs),base=base,unfilled=dict(water),strata=dict(meta),failures=dict(cause),
        incomplete=dict(missing),issues=issues),checksums

def required(g):
    assert g=='reviews'
    return read(D/'registration.json')['tools']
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
        assert set(methods)=={m for c in required(g)for m in grade.outputs(c)if not m.endswith('_top')}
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
