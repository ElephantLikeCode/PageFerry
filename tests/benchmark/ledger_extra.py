"""Supplementary ledgers only. The primary 48-paper ledger is independent.
Reuse the same validators, per-case comparison, pairing and CSV writer.
"""
from ledger_full import *
extra=['manuals','manualneg']
def required(g):
    if g in extra:return 'pf059 pf058 gamma cloner fixed maforn margin margin11 zotero pdfanno'.split()
    assert g in splits
    return ['pf059','pf058']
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
                expected={'pf058':'release-test.html','pf059':'test59.html'}[e]
                if 'qa'in run:assert run['qa']==main[expected],(code,e,run['qa'])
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
    base='pf059_xfdf'if g=='forms'else'pf059'
    if base not in methods and partial:base=next(iter(methods),None)
    if base:
        refs={x['id']:x['truth']for x in methods[base]}
        assert all(refs[x['id']]==x['truth']for rows in methods.values()for x in rows)
    return methods,dict(n=total,positive=sum(z['page']is not None for z in paired.values()),books=nr,
        active=len(docs),base=base,unfilled=dict(water),strata=dict(meta),failures=dict(cause),
        incomplete=dict(missing),issues=issues),checksums
def export(split_list,partial,verify=False):
    expected=['release-test.html','test59.html']
    builds={t:sha(D/t)for t in expected}
    ledger=D/('supplement' if split_list==extra else 'regress59')
    ledger.mkdir(exist_ok=True)
    summary={};sets=[];locks={}
    for g in split_list:
        methods,about,checks=collect(g,builds,partial,verify)
        locks.update(checks)
        base=about['base']
        print(g,about['n'],about['positive'],'base',base,'pending',about['incomplete'],flush=True)
        if not base:continue
        csvs(g,methods,ledger/'paired')
        pack={}
        for name,rows in methods.items():
            tot=metric(rows)
            if name!=base:
                tot['comparison']=paired(methods[base],rows)
            pack[name]=tot
            sets.append((g,name,rows))
            if name in (base,'pf058','gamma','gamma_plain','zotero','pdfanno'):
                print(' ',name,tot['exact'],tot['miss'],tot['defer'],tot['fail'],tot['noGeom'],tot.get('unsafe',{}))
        summary[g]={'info':about,'results':pack,'cuts':cuts(g,methods)}
    write(ledger/'public-inputs.json',locks)
    write(ledger/'tables.json',summary)
    dump_details(ledger/'results.csv',sets)
    print('rows',sum(len(v)for _,_,v in sets),'pairs',len(locks))
    return summary
if __name__=='__main__':
    export(extra if '--manuals'in sys.argv else splits,'--partial'in sys.argv,'--verify'in sys.argv)
