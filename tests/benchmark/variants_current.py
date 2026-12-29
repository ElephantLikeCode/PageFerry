"""Replay of versions 0.5.8-0.6.8, not a new blind test. The primary 48-paper ledger is independent.
Reuse the same validators, per-case comparison, pairing and CSV writer.
"""
from ledger_full import *
extra=['manuals','manualneg']
def required(g):
    return ['pf058','pf062','pf063','pf065','pf066','pf068']+([]if g in ['reviews','reviewneg']else['align','exactmap'])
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
                expected={'pf058':'release-test.html','pf062':'test62.html','pf063':'test63.html','pf065':'test65.html','pf066':'test66.html','pf068':'test68.html'}[e]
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
    base='pf058_xfdf'if g=='forms'else'pf058'
    if base not in methods and partial:base=next(iter(methods),None)
    if base:
        refs={x['id']:x['truth']for x in methods[base]}
        assert all(refs[x['id']]==x['truth']for rows in methods.values()for x in rows)
    return methods,dict(n=total,positive=sum(z['page']is not None for z in paired.values()),books=nr,
        active=len(docs),base=base,unfilled=dict(water),strata=dict(meta),failures=dict(cause),
        incomplete=dict(missing),issues=issues),checksums

def export(partial,verify):
    tools=['release-test.html','test62.html','test63.html','test65.html','test66.html','test68.html']
    builds={t:sha(D/t)for t in tools}
    dest=D/('current-preview'if partial else'variants-current')
    dest.mkdir(exist_ok=True)
    sets=[];meta={};index={};stamps={}
    groups=([]if D.name=='reserve'else splits+extra)+['reviews','reviewneg']
    for g in groups:
        methods,about,checks=collect(g,builds,partial,verify)
        index.update(checks)
        base=about['base']
        assert base==('pf058_xfdf'if g=='forms'else'pf058'),(g,base)
        if not partial:assert not about['incomplete']
        csvs(g,methods,dest/'paired')
        if g=='forms':
            assert all(not n.startswith('pf')or '_xfdf'in n for n in methods)
        table={}
        for name,rows in methods.items():
            tot=metric(rows)
            if g=='reviews':
                unk=tot.pop('negative',{})
                written=tot.pop('unsafe',{})
                detail=tot.pop('negativeDetail',{})
                assert not(set(unk)|set(written))-{'unknown'}
                tot.update(unknown=unk.get('unknown',0),unverified=written.get('unknown',0),unknownDetails=detail)
                assert tot['unknown']+tot['n']==len(rows)
                for z in rows:
                    if z['kind']=='unknown':
                        z['truth']='unverified'
                        if z['result']=='unsafe':z['result']='placed_unknown'
            if name!=base:tot['comparison']=paired(methods[base],rows)
            table[name]=tot;sets.append((g,name,rows))
        meta[g]=dict(info=about,results=table,cuts=cuts(g,methods))
        for m in required(g):
            for code in checks:
                marker=m+'/'+code
                record=D/'scores'/(code+'-'+m+'.json')
                if marker in stamps:raise ValueError(marker)
                if partial and not record.exists():continue
                stamps[marker]=dict(run=sha(D/'outputs'/m/code/'run.json'),score=sha(record))
        print(g,about['n'],{k:(v['exact'],v['miss'],v.get('unverified',sum(v.get('unsafe',{}).values())))for k,v in table.items()if '_all'not in k},flush=True)
    for k in ['62','63','65','66','68']:
        uid=read(D/('all-before-'+k+'.json'))
        assert uid['test']==builds['test'+k+'.html']
        for code,info in index.items():
            y=uid['inputs'][code]
            assert y[1:5]==[info[k]for k in ('lock','truth','source','target')]and y[5]==info['size']
    write(dest/'verified.json',dict(apps=builds,script=sha(Path(__file__)),checked=verify,scores=stamps))
    write(dest/'tables.json',meta)
    write(dest/'public-inputs.json',index)
    dump_details(dest/'results.csv',sets)
    print('rows',sum(len(r)for _,_,r in sets),len(index),'scores',len(stamps))
if __name__=='__main__':export('--partial'in sys.argv,'--verify'in sys.argv)
