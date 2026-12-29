"""Prepare a shareable report. Only the allowlisted PUBLIC experiment
records below are eligible. No observed comment, page text or page image."""
from ledger58 import D,read,write,sha,Counter,Path,splits
import sys,statistics,json,re,hashlib,platform
from collections import defaultdict
checks=D/'ledger'
trial='--preview' in sys.argv
def fromdisk(name,default=None,required=False):
    path=D/name
    if path.is_file():return read(path)
    if required and not trial:raise FileNotFoundError(name)
    return default
def stat(group,root=D):
    locks=[]
    for f in sorted((root/'pairs').glob('*/lock.json')):
        m=read(f)
        if m['split']!=group:continue
        assert m['personal'] is False
        if m['n']:assert sha(f.parent/'truth.json')==m['gold']
        locks.append(m)
    info=dict(pairs=len(locks),eligible=sum(bool(m['n']) for m in locks),n=sum(m['n']for m in locks))
    for k in ('reject','flow','unique_counts','sampled'):
        cnt=Counter()
        for m in locks:
            if isinstance(m.get(k),dict):cnt.update(m[k])
        if cnt:
            assert all(re.fullmatch(r'[a-zA-Z0-9_/-]+',x)and type(v)==int for x,v in cnt.items())
            info[k]=dict(cnt)
    for k in ('links','available','identity','same_text','extract'):
        c=[m[k]for m in locks if type(m.get(k))in (bool,int)]
        if c:info[k]=sum(c)
    return info
def split_pages(group):
    if group=='confirmcross':
        stems=[['pf057','pf058','gamma','cloner','fixed','maforn','margin','margin11','zotero','pdfanno']]
    else:
        stems=[[x for x in ('pf052','pf053',*current,'gamma','cloner','fixed','maforn','margin','margin11','zotero','pdfanno')] for current in (['pf054','pf057','pf058'],['pf054','pf057'],['pf054'])]
    file=next((q for q in [D/(group+'-'+'-'.join(names)+'.json')for names in stems] if q.exists()),None)
    if not file:
        if trial:return {}
        raise FileNotFoundError(group)
    data=read(file)
    result={}
    expected=stat(group)['n']
    for tag in sorted({q['method']for q in data}):
        rows=[x for x in data if x['method']==tag]
        assert len(set(x['id']for x in rows))==len(rows)==expected
        counters=Counter(x['result']for x in rows)
        result[tag]=dict(n=expected,exact=counters['exact'],defer=counters['defer'],fail=counters['failed'],
            miss=expected-counters['exact']-counters['defer']-counters['failed'],overlap=sum(x['f']>=.9 for x in rows),
            f=round(statistics.mean(x['f']for x in rows),4),both=sum(x.get('start',False)and x.get('end',False)for x in rows),
            oneNote=sum(x.get('notes')==1 and x['result']=='exact'for x in rows),outcomes=dict(counters))
        # Complete equality includes a fragment on each of two pages.
        assert result[tag]['exact']<=result[tag]['both']
    if not trial:assert 'pf058_all'in result and 'pf057_all'in result and 'gamma'in result and 'zotero_top'in result
    return result
def reader_limit():
    data={}
    for k,g in (('oracle','hold'),('oracle-more','confirm')):
        data[g]={}
        for t in ['gamma','pf057','pf058']+(['pf052','pf054']if g=='hold'else[]):
            row=fromdisk(k+'/'+t+'.json',required=True)
            if row:
                assert row['total']==stat(g)['n']
                assert row['flagged_exact']+row.get('flagged_missing',0)+row.get('flagged_off',0)==row['total']
                assert row['all_exact']+row.get('all_off',0)+row.get('all_missing',0)==row['total']
                data[g][t]=row
    return data
def geometry():
    groups=defaultdict(dict)
    for item in read(D/'shape-summary.json'):
        assert item['pair']in ('mzSame','mzInsert','mzMoved')
        assert item['total']==(15 if item['tool'].startswith('zotero')else 53)
        groups[item['pair']][item['tool']]={k:v for k,v in item.items()if k not in ('pair','tool')}
    if not trial:
        assert len(groups)==3
        for g in groups.values():assert {'pf058','pf058_guided','pf057','pf057_guided','cloner_guided','gamma','fixed','cloner','zotero'}<=set(g)
    return groups
def semantic():
    details=read(D/'semantic-context.json')
    base=read(D/'semantic-audit.json')
    result=dict(count=len(base),matched=sum(x['source']for x in base),literal=sum(x['literal']for x in base))
    for tag in ('normal','broken'):
        sub=[q for q in details if q['tag']==tag]
        resolved=[q for q in sub if q['evidence']]
        by={m:dict(Counter(x['results'][m]for x in resolved))for m in resolved[0]['results']}
        result[tag]=dict(n=len(sub),eligible=len(resolved),agrees=sum(x.get('agrees',False)for x in resolved),breakdown=by)
        if not trial:assert 'pf058'in by
    return result
def budgets():
    info={}
    for x in ['dbde','dben']:
        run=fromdisk('outputs/pdfanno-long/'+x+'/run.json',required=True)
        if not run:continue
        active=run['ok'];item=read(D/'pairs'/x/'lock.json')
        assert run['input_sha256']==item['input_sha256']
        record=fromdisk('scores/'+x+'-pdfanno-long.json',required=True)
        rows=[r for r in record['rows']if r['method']=='pdfanno']if record else[]
        info[x]=dict(ok=active,seconds=run['sec'],n=item['n'],exact=sum(r['result']=='exact'for r in rows),
            overlap=sum(r['near']for r in rows),failed=sum(r['result']=='failed'for r in rows))
    return info
def failure_detail(name):
    f=fromdisk('outputs/pdfanno/'+name+'/run.json')
    if not f:return None
    return f.get('error','')if re.fullmatch('[A-Za-z_]*',f.get('error',''))else 'other'
def staff():
    # Local synthetic regressions. This table has no excerpts or filenames.
    out={}
    for tag in ('055','056','057','058'):
        cache=fromdisk('carry'+tag+'.json')
        if not cache:continue
        group={}
        for k,row in cache.items():
            if k in ('inbox','guard','fresh','middle','library') or k.startswith('header-'):
                assert all(t in ('correct','wrong','unsafe','held','blocked')for t in row['result'])
                group[k]=row['result']
        out[tag]=group
    return out
def long_book():
    row=fromdisk('capacity-results.json',{},True)
    take={'pf055','pf057','pf058','gamma','gamma_long','gamma_long_plain','fixed','cloner','zotero','zotero_top','margin11','margin11_top','pdfanno','maforn'}
    data={k:v for k,v in row.items()if k in take}
    m=read(D/'pairs/fullLibrary/lock.json')
    assert m['personal'] is False
    if not trial:
        assert {'pf058','gamma','gamma_long','zotero','fixed','cloner','margin11','pdfanno'}<=data.keys()
        assert data['pf058']['build']==sha(D/'v058.html')and data['pf058']['network']==0
    return dict(count=m['n'],pages=m['pages'],selection=m['selection'],sha=m['original'],flow=m['diagnosis'],tools=data)
def contents(suites,alt=False,source=D):
    table={}
    want=('cloner','align','exactmap','fixed','gamma','gamma_plain','gamma_all','maforn','maforn_plain','margin','margin_top','margin11','margin11_top','zotero','zotero_top','pdfanno','pdfanno_plain')
    for g,item in suites.items():
        info=item['info'];rows=item['results']
        if not trial:
            assert not info['incomplete'],(g,info['incomplete'])
            assert info['base']==('pf059'if alt else'pf058')+('_xfdf'if g=='forms'else'')
            assert info['base'] in rows
        for tag,z in rows.items():
            assert tag in want or re.fullmatch('pf0(4|5[245789]?|60)(_xfdf)?(_all)?',tag),tag
            assert z['total']==info['n']
            assert z['n']==info['positive']
            assert sum(z[k]for k in ('exact','miss','defer','fail','block','noGeom'))==z['n']
            assert z['exact']<=z['near']<=z['exact']+z['miss']
            assert sum(z.get('negative',{}).values())+z.get('unknown',0)+z['n']==z['total']
            c=z.get('comparison')
            if c is not None:
                assert c['both']+c['a']+c['b']+c['neither']==c['n']==z['n']
                assert c['both']+c['a']==rows[info['base']]['exact']
                assert c['both']+c['b']==z['exact']
                assert abs(c['gain']-(c['a']-c['b'])/c['n'])<=.000051
        if not trial or info['n']:
            info.update(flow=stat(g,source))
        table[g]=item
    return table
def suggestions():
    result={}
    for group in ['confirm','hold','dev']:
        rows={m:[]for m in ('pf04','pf057','pf058')}
        for p in sorted((D/'pairs').glob('ar*/lock.json')):
            c=read(p)
            if c['split']!=group or not c['n']:continue
            for m in list(rows):
                path=D/'scores'/(p.parent.name+'-'+m+'.json')
                if trial and not path.exists():continue
                raw=read(path)
                marks=[t for t in raw['rows']if t['method']==m+'_top']
                assert len(marks)==c['n'],(group,m,len(marks))
                rows[m].extend(marks)
        result[group]={}
        for m,items in rows.items():
            if not items:continue
            n=len(items)
            ok=sum(t['result']=='exact'for t in items)
            miss=sum(bool(t['pred'])and t['result']!='exact'for t in items)
            result[group][m]=dict(n=n,exact=ok,miss=miss,remaining=n-ok-miss)
    return result

def public_pdfs(manifest):
    """Aggregate public PDF types, links, and outcomes. No annotation text."""
    out={}
    for tag,base in [('readers',D),('reserve',D/'reserve')]:
        path=base/'open-review'
        if trial and not (path/'measures.json').exists():continue
        src=read(path/'attachments.json')
        notes=Counter();flow=Counter()
        for source in src.values():
            if source.get('duplicate'):continue
            notes.update(source.get('objects',{}))
        for item in read(path/'measures.json').values():flow.update(item.get('flow',{}))
        catalog=read(path/'clean-inputs.json')
        kinds=Counter()
        for x in catalog.values():
            if x['split']=='cleanfront':kinds.update(x['strata'])
        nonempty=[k for k,v in src.items()if v.get('marks')and not v.get('duplicate')]
        info=dict(pages=len(read(path/'index.json')),attachments=len(src),distinct=len({v['sha']for v in src.values()if v.get('sha')}),
            eligible=len(nonempty),articles=len({src[k]['sources'][0]for k in nonempty}),
            final=sum(bool(v.get('sha'))for v in read(path/'finals.json').values()),fileCount=len(catalog)//2,
            objects=sum(kinds.values()),subtypes=dict(kinds),marks=sum(v['marks']for v in src.values()if not v.get('duplicate')),
            roots=dict(notes),flow=dict(flow))
        for name in ['index.json','attachments.json','finals.json','measures.json','clean-inputs.json']:
            manifest[tag+'_src_'+name.split('.')[0]]=sha(path/name)
        native={}
        for name in ('cleanfront','cleandup'):
            folder=base/'native-ledger'/name
            if trial and not(folder/'tables.json').exists():folder=base/'native-ledger'/(name+'-partial')
            if trial and not(folder/'tables.json').exists():continue
            records=read(folder/'tables.json')
            cases=read(folder/'cases.json')
            if not trial:
                must={'pf058','pf060','gamma','gamma_all','gamma_plain','maforn','maforn_plain','cloner','fixed'}
                must.update(['align','exactmap','pf061','pf062','pf063','pf065','pf066','pf068'])
                if tag=='readers':must.add('pf059')
                if name=='cleanfront':must.update({'cloner_guided','pf058_guided'})
                assert must==set(records),(tag,name,set(records),must)
            for key,row in records.items():
                assert row['n']==info['objects']and row['unique']==sum(row[k]for k in ('exact','miss','absent','fail'))
                assert sum(t['n']for t in row['byType'].values())==row['n']
                assert row['risk']<=row['n']-row['unique']
                assert row['unchanged']<=row['pdf']<=info['fileCount']
                assert len(cases[key])==info['fileCount']
                assert set(cases[key])=={k for k,v in catalog.items()if v['split']==name}
            for member in ['results.csv','cases.json','verified.json','tables.json']:
                manifest[tag+'_'+name+'_'+member.split('.')[0]]=sha(folder/member)
            native[name]=records
        raw={}
        if not trial or (base/'authentic/results.json').exists():
            original=read(base/'authentic/results.json')
            assert set(original)==set(('pf058','pf060','gamma','cloner','cloner_guided','fixed','maforn'))
            for member in ['seal.json','results.json']:
                manifest[tag+'_auth_'+member.split('.')[0]]=sha(base/'authentic'/member)
            observed=read(base/'authentic/seal.json')
            assert observed['source']==sha(path/'attachments.json') and observed['target']==sha(path/'clean-inputs.json')
            for key,row in original.items():
                assert row['n']==info['objects'] and row['books']==info['fileCount']
                assert row['strict']<=row['lf']<=row['geometry']<=min(row['provided'],row['n'])
                raw[key]={k:v for k,v in row.items()if k!='cases'}
        retry={}
        for g in ('reviews','reviewneg','cleanfront','cleandup'):
            retry_path=base/('local-gamma-'+g+'.json')
            if not retry_path.exists():continue
            receipt=read(retry_path)
            retry[g]=dict(first=len(receipt),restored=sum(int(a['ok'])for a in receipt.values()),codes=dict(Counter(str(a['code'])for a in receipt.values())))
            manifest[tag+'_retry_'+g]=sha(retry_path)
        out[tag]=dict(inventory=info,native=native,raw=raw,retry=retry)
    audit=D/'audit-ledger'/'complete'
    if trial and not(audit/'tables.json').exists():audit=audit.parent/'preview'
    if not trial or (audit/'tables.json').exists():
        table=read(audit/'tables.json')
        for k,v in table.items():
            assert v['scored']['n']==109 and v['removed']['total']==8 and v['unknown']['total']==49
        if not trial:assert {'pf058','pf059','pf058_all','gamma','gamma_plain','zotero','margin11','pdfanno','maforn','cloner'}<=set(table)
        for member in ['results.csv','verified.json','tables.json']:
            manifest['audit_'+member.split('.')[0]]=sha(audit/member)
        out['audit']=table
    correction=fromdisk('native-ledger/original-cloner.json',{},required=True)
    if correction:
        raw=sum(q['original']['status']=='ok'for q in correction.values())
        first=sum(q['neutral']=='ok'for q in correction.values())
        out['correction']=dict(raw=raw,neutral=first)
        manifest['native_diagnosis']=sha(D/'native-ledger/original-cloner.json')
    return out

def supplementary(manifest):
    paths={'gcc':'supplement','candidate':'regress59','readers':'review-ledger','reserve':'reserve/review-ledger'}
    packed={}
    for study,folder in paths.items():
        root=D/folder
        if trial and not(root/'tables.json').is_file():continue
        table=read(root/'tables.json')
        if not trial:
            assert set(table)==({'manuals','manualneg'}if study=='gcc'else set(splits) if study=='candidate'else {'reviews','reviewneg'})
        data=contents(table,alt=study in ('candidate','gcc'),source=D/'reserve'if study=='reserve'else D)
        for k,name in [('results','results.csv'),('inputs','public-inputs.json')]:
            manifest[study+'_'+k]=sha(root/name)
        with (root/'results.csv').open('r',encoding='utf8')as f:n=sum(1 for _ in f)-1
        packed[study]=dict(groups=data,rows=n,inputs=len(read(root/'public-inputs.json')))
    for k,filename in [('experimental','v059.html'),('pf059','test59.html'),('gcc_receipt','manual-check/extra-before.json'),
           ('gcc_catalogue','manual-check/inputs.json'),('gcc_lock','manual-check/manual-lock.json'),
           ('reader_seal','open-review/reader-before.json'),('reader_sample','open-review/reader-sample.json'),
           ('reader_audit','open-review/reader-audit.json'),('typed_seal','open-review/clean-before.json'),
           ('reserve_sample','reserve/open-review/prospective.json'),('reserve_control','reserve/open-review/reserve-controls.json'),
           ('reserve_seal','reserve/open-review/reserve-before.json'),('pf060','test60.html'),('editorial','v060.html')]:
        if not trial or (D/filename).exists():manifest[k]=sha(D/filename)
    if not trial:
        receipts=read(D/'manual-check/extra-before.json')
        assert receipts['v058.html']==manifest['standalone']and receipts['v059.html']==manifest['experimental']
        assert receipts['manual-check/manual-lock.json']==manifest['gcc_lock']
        assert receipts['test59.html']==manifest['pf059']
        assert read(D/'manual-check/manual-lock.json')['inputs']==manifest['gcc_catalogue']
        for k,x in [('reader_seal','open-review/reader-before.json'),('reserve_seal','reserve/open-review/reserve-before.json')]:
            builds=read(D/x)['app']
            assert builds['release-test.html']==manifest['pf058']and builds['v058.html']==manifest['standalone']
            assert builds['test59.html'if k=='reader_seal'else'test60.html']==manifest['pf059'if k=='reader_seal'else'pf060']
            assert builds['v059.html'if k=='reader_seal'else'v060.html']==manifest['experimental'if k=='reader_seal'else'editorial']
        for g,item in packed['candidate']['groups'].items():
            base=read(checks/'tables.json')[g]
            assert item['info']['n']==base['info']['n']
            for k,r in item['results'].items():
                if k.startswith('pf058'):
                    value=base['results'][k]
                    assert {n:t for n,t in r.items()if n!='comparison'}=={n:t for n,t in value.items()if n!='comparison'}
    return packed

def summarize():
    suites=read(checks/'tables.json')
    if not trial:assert set(suites)==set(splits)
    tools=read(Path('docs/review03.json'))['toolchain']
    tools.update(zotero='0.2.1 @ 0eb9eb8f74bfafc9f180a1d0b8b2289d1347ffd1',reader='11.0',pdfbox='3.0.8',pymupdf='1.26.5',arxivedits='113913d68522c1c8428d8e191d5c9bed633da6ce')
    version='0.5.8'  # The pre-registered comparison, retained across later releases.
    current=read(Path('package.json'))['version']
    builds=read(Path('tests/benchmark/editions.json'))['layers']
    assert {version,current}<=set(builds)
    runs=read(D/'form-integrity.json')
    forms={tag:dict(sum((Counter(n) for n in books.values()),Counter()))for tag,books in runs.items()}
    # Keep zeroes and nonappearance of /Perms distinct from absence of output.
    for tag,books in runs.items():
        for field in ('same_text','same_widgets','same_boxes','perm_after','no_file','original','new_fields','prefix','added','missing'):
            forms[tag][field]=sum(int(item.get(field,0))for item in books.values())
    manifest={k:sha(D/f) for k,f in {
        'baseline':'baseline/test.html','pf05':'final-test.html','pf052':'manual-test.html',
        'pf054':'proof-test.html','pf055':'title-test.html','pf057':'candidate-test.html',
        'standalone':'v058.html','candidate':'v057.html','pf058':'release-test.html','addendum':'confirm-addendum.json','before':'confirm-frozen.json','after':'confirm-lock.json',
        'initial':'freeze.json','short':'short-freeze.json','manual':'py-lock.json',
        'qasper':'qasper-lock.json','cross':'seam-lock.json','ledger':'ledger/results.csv',
        'pairs':'ledger/public-inputs.json'}.items() if (D/f).is_file()}
    if not trial:
        assert manifest['standalone']==builds[version]['standalone']==sha(Path('dist/PageFerry-0.5.8.html'))
        assert manifest['pf058']==builds[version]['test']
        assert sha(Path('dist/PageFerry.html'))==builds[current]['standalone']
        assert sha(Path('qa/test.html'))==builds[current]['test']
        extra=read(D/'confirm-addendum.json')
        assert extra['original']==manifest['before']
        assert extra['extra']['release-test.html']==manifest['pf058']
        assert extra['extra']['v058.html']==manifest['standalone']
        assert 'before'in manifest and 'after'in manifest
        assert read(D/'confirm-lock.json')['freeze']==manifest['before']
    newset=fromdisk('confirm-lock.json',{})
    enroll={k:newset.get(k,[]) for k in ('overlap','missing')}
    with (checks/'results.csv').open('r',encoding='utf8')as f:count=sum(1 for _ in f)-1
    table=contents(suites)
    data=dict(version=version,release=current,preview=trial,sha256=manifest,toolchain=tools,experiments=table,
              correction=reader_limit(),additional=enroll,publicIds=len(read(checks/'public-inputs.json')),
              geometry=geometry(),cross={g:split_pages(g)for g in ('qacross','crosspaper','confirmcross')},
              crossFlow={g:stat(g)for g in ('qacross','crosspaper','confirmcross')},
              forms=forms,rival=semantic(),workload=long_book(),
              integrity=fromdisk('capacity-integrity.json',{},required=True),timeout=budgets(),regression=staff(),records=count,
              firstSuggestions=suggestions(),sensitivity=fromdisk("reader-sensitivity.json",{},True),manualSplit=fromdisk("split-options.json",{},True),
              supplement=supplementary(manifest),publicReview=public_pdfs(manifest))
    from additional import scan
    data['extensions']=scan(manifest)
    from late_panels import inspect_papers
    data['trials']=inspect_papers(manifest)
    # The human- and machine-readable summaries share one ledger.
    for g,tools in data['correction'].items():
        if g not in table:continue
        for t,b in tools.items():
            row=table[g]['results']['gamma_plain'if t=='gamma'else t]
            assert b['total']==row['n']
            assert b['flagged']==b['total']-row['exact']-row['miss']
    s=json.dumps(data,sort_keys=True,ensure_ascii=True)
    assert not re.search(r'(?:[a-z]:[\\/]|/users/|\.pdf"|private-|localhost|https?:|sensitive|personal-)',s,re.I)
    file=checks/'preview.json'if trial else Path('docs/review05.json')
    write(file,data)
    print('review',sha(file),len(table),data['publicIds'],count,file.stat().st_size,'preview'if trial else'final')
if __name__=='__main__':summarize()
