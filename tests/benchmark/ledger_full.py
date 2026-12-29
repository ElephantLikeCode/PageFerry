# Loader correction. The added QA build appears in the method map in
# ledger58.py but is missing from its list of files to hash. The one
# additional list member below completes this list. All counters, labels,
# comparisons and the scoring code remain identical to the sealed version.
"""Aggregate score exports by immutable key. No user folders, texts, file
names from user documents or glyph coordinates are needed for the ledger.
A withheld result is neither a correctly transferred note nor a wrong write.
"""
from pathlib import Path
from collections import Counter,defaultdict
import json,os,sys,hashlib,csv,math,statistics
D=Path(os.environ.get('PF_LAB','local/round05')).resolve()
def read(p):return json.loads(p.read_text(encoding='utf8'))
def write(p,z):p.write_text(json.dumps(z,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n',encoding='ascii')
def sha(p):
    h=hashlib.sha256()
    with p.open('rb')as f:
        for blk in iter(lambda:f.read(262144),b''):h.update(blk)
    return h.hexdigest()
engines='pf058 pf057 pf055 pf054 pf052 pf05 pf04 gamma cloner fixed maforn margin margin11 zotero pdfanno'.split()
splits='confirm hold dev qarevised qahard qacontrol tex identity forms stress short shortneg python pyneg competitor'.split()
def required(g):
    if g=='confirm':return [m for m in engines if m not in ('pf05','pf052','pf054','pf055')]
    core=engines.copy()
    if g not in ('hold','dev','tex','identity','stress','forms'):core.remove('pf04')
    if g in ('qahard','competitor','python','pyneg'):core.remove('pf05')
    return core
def records(g):
    return [x for x in sorted((D/'pairs').glob('*/lock.json'))if read(x)['split']==g]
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
                expected={'pf04':'baseline/test.html','pf05':'final-test.html','pf052':'manual-test.html','pf054':'proof-test.html','pf055':'title-test.html','pf057':'candidate-test.html','pf058':'release-test.html'}[e]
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
    base='pf058_xfdf'if g=='forms'else'pf058'
    if base not in methods:base='pf057_xfdf'if g=='forms'else'pf057'
    if base not in methods:base='pf054_xfdf'if g=='forms'else'pf054'
    if base not in methods:base='pf052_xfdf'if g=='forms'else 'pf052'
    if base not in methods and partial:base=next(iter(methods),None)
    if base:
        refs={x['id']:x['truth']for x in methods[base]}
        assert all(refs[x['id']]==x['truth']for rows in methods.values()for x in rows)
    return methods,dict(n=total,positive=sum(z['page']is not None for z in paired.values()),books=nr,
        active=len(docs),base=base,unfilled=dict(water),strata=dict(meta),failures=dict(cause),
        incomplete=dict(missing),issues=issues),checksums

def r3(n):return round(float(n),4)
def metric(rows):
    docs=defaultdict(list);negative=Counter();positive=[];unsafe=Counter();bykind=defaultdict(list);other=Counter()
    for x in rows:
        if x['positive']:
            positive.append(x)
            docs[x['pair']].append(x)
            bykind[x['kind']].append(x)
        else:
            negative[x['kind']]+=1
            if x['placed']:unsafe[x['kind']]+=1
            if x['result'] in ('failed','blocked'):other['unresolved']+=1
            if x.get('no_geom'):other['no_geom']+=1
            if x.get('on_copy_exact'):other['on_copy']+=1
    p=positive
    ct=Counter(x['result']for x in p)
    out=dict(total=len(rows),n=len(p),docs=len(docs),exact=ct['exact'],near=sum(x['near']for x in p),
        miss=sum(x['mismatch']for x in p),defer=ct['defer'],fail=ct['failed'],block=ct['blocked'],
        noGeom=sum(bool(x.get('no_geom'))for x in p),
        withNote=sum(x['exact']and x['body']and x['n']>0 for x in p),changedNote=sum(x['n']>0 and not x['body']for x in p),
        literal=sum(x['mismatch']and x.get('readback',False)for x in p),
        anyText=sum(x.get('page_text',False)for x in p),
        outcome=dict(ct),
        meanF=r3(statistics.mean(x['f']for x in p))if p else None,
        macro=r3(statistics.mean(sum(x['exact'] for x in v)/len(v)for v in docs.values()))if docs else None,
        strata={k:[len(v),sum(x['exact']for x in v),sum(x['mismatch']for x in v),sum(x['near']for x in v)]for k,v in bykind.items()})
    assert sum(out[k]for k in ['exact','miss','defer','fail','block','noGeom'])==out['n'],(out,p[0]['method'])
    if negative:out.update(negative=dict(negative),unsafe=dict(unsafe),negativeDetail=dict(other))
    if any('recovered'in x for x in rows):
        out['import']=[sum(x.get(k,False)for x in rows)for k in ('recovered','contiguous','text_adjust')]
        out['importN']=sum('recovered'in x for x in rows)
    return out
def paired(control,other):
    """First argument is the current app, second the comparator.
    Percentages are absolute notes recovered, not conditional precision."""
    if not control or not other:return None
    comp={r['id']:r for r in other}
    pairs=[(r,comp[r['id']])for r in control if r['positive']]
    if not pairs:return None
    import numpy as np
    pts=defaultdict(Counter); x=Counter()
    for u,v in pairs:
        assert u['truth']==v['truth']and u['id']==v['id']
        a=u['exact'];b=v['exact'];n=pts[u['pair']]
        n['delta']+=int(a)-int(b);n['n']+=1
        x['both'if a and b else 'a'if a else 'b'if b else 'neither']+=1
        if u['placed']and v['placed']:
            x['shared']+=1;x['a_on_shared']+=int(a);x['b_on_shared']+=int(b)
        if u['result']not in ('failed','blocked')and v['result']not in ('failed','blocked'):
            x['complete']+=1;x['a_complete']+=int(a);x['b_complete']+=int(b)
    d=np.array([[pts[k]['delta'],pts[k]['n']]for k in sorted(pts)],dtype='float64')
    out={k:x[k]for k in ('both','a','b','neither','shared','a_on_shared','b_on_shared','complete','a_complete','b_complete')}
    out.update(n=len(pairs),docs=len(d),gain=r3(d[:,0].sum()/d[:,1].sum()),byDoc=r3((d[:,0]/d[:,1]).mean()),
        ahead=int((d[:,0]>0).sum()),behind=int((d[:,0]<0).sum()))
    if len(d)>=5:
        rng=np.random.default_rng(2735661)
        idx=rng.integers(0,len(d),size=(6000,len(d)))
        res=d[idx].sum(axis=1)
        out['ci']=[r3(t)for t in np.quantile(res[:,0]/res[:,1],[.025,.975])]
    return out

def csvs(g,methods,folder):
    folder.mkdir(exist_ok=True,parents=True)
    for m,v in methods.items():
        if not v:continue
        with (folder/(g+'-'+m+'.csv')).open('w',encoding='utf8',newline='')as file:
            w=csv.writer(file,lineterminator='\n');w.writerow(('id','input','truth','pred'))
            for z in sorted(v,key=lambda x:x['id']):
                if not z['positive']:continue
                # Compare exact *recovery*. Withholding is deliberately not
                # scored as a correct transfer. Precision reported separately.
                pred=z['pred']or z['result']
                if z.get('no_geom'):pred='no_geometry'
                w.writerow((z['id'],g+'-'+z['kind'],z['truth'],pred))
def dump_details(path,sets):
    columns='group method id kind subclass witness truth prediction outcome exact overlap90 f1 extra missing body_ok unique_page literal_copy on_a_copy page_text rebuilt'.split()
    with path.open('w',encoding='utf8',newline='')as f:
        writer=csv.writer(f,lineterminator='\n')
        writer.writerow(columns)
        for g,m,v in sets:
            for x in sorted(v,key=lambda d:d['id']):
                pos=x['positive'];status=x['result']
                if x.get('no_geom'):status='no_geometry'
                if status=='unsafe':status='disputed'if x['kind']=='broken'else'placed_'+x['kind']
                overlap=int(x['near'])if pos else ''
                exact=int(x['exact'])if pos else ''
                writer.writerow((g,m,x['id'],x['kind'],x['kind2'],x['evidence'],x['truth'],x['pred']if x['placed']else'',status,
                    exact,overlap,x['f']if pos else'',x['extra']if pos else'',x['missing']if pos else'',
                    int(x['body'])if x['n']else'',int(pos),int(x['readback']),x.get('on_copy_exact',''),x.get('page_text',''),x.get('recovered','')))
def export(split_list,partial,verify=False):
    expected=['baseline/test.html','final-test.html','manual-test.html','proof-test.html','title-test.html','candidate-test.html','release-test.html']
    builds={t:sha(D/t)for t in expected}
    ledger=D/'ledger'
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
            if name in (base,'pf052','gamma','gamma_plain','zotero','pdfanno'):
                print(' ',name,tot['exact'],tot['miss'],tot['defer'],tot['fail'],tot['noGeom'],tot.get('unsafe',{}))
        summary[g]={'info':about,'results':pack,'cuts':cuts(g,methods)}
    write(ledger/'public-inputs.json',locks)
    write(ledger/'tables.json',summary)
    dump_details(ledger/'results.csv',sets)
    print('rows',sum(len(v)for _,_,v in sets),'pairs',len(locks))
    return summary

def cuts(g,methods):
    views={}
    def subset(name,fn):
        data={}
        for method,v in methods.items():
            x=[z for z in v if z['positive']and fn(z)]
            if not x:continue
            s=metric(x)
            data[method]=[s[k]for k in ('n','exact','miss','near','fail','noGeom')]
        if data:views[name]=data
    if g in ('confirm','hold','dev'):
        subset('annotated_alignments',lambda z:z['manual'])
        subset('other_alignments',lambda z:not z['manual'])
        subset('moved_page',lambda z:z['pages'])
    if g in ('python','pyneg','short','shortneg','tex','forms','confirm','hold','dev','qarevised','qahard'):
        subset('tiny',lambda z:z['length']<=3)
        subset('short',lambda z:3<z['length']<=8)
        subset('long',lambda z:z['length']>8)
    if g=='python':
        subset('one_side',lambda z:z['evidence']in('before','after'))
        subset('other',lambda z:z['evidence']not in('before','after'))
        subset('excerpt',lambda z:z['pair']in('py00','py23'))
    # Common rows whose native Zotero widget reconstruction already agrees
    # with the expected source. Keep the unfiltered denominators as primary.
    for key in ('zotero','margin11'):
        if key in methods:
            a={z['id']for z in methods[key]if z.get('recovered')}
            subset(key+'_verified_source',lambda z:z['id']in a)
    return views
if __name__=='__main__':
    chosen=[t for t in sys.argv[1:]if not t.startswith('--')]
    export(chosen or splits,'--partial'in sys.argv,'--verify'in sys.argv)
