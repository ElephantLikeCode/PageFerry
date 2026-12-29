"""Registration and outcome checks for follow-up studies.

Only aggregate scores and input fingerprints. Keep engineering replays
separate from the published confirmation and the second out-of-sample set.
"""
from ledger_full import D, read, sha, splits
from pathlib import Path
from collections import Counter
import sys, csv
preview='--preview' in sys.argv
def scan(hashes):
    def link(key,src):
        if preview and not src.is_file():return False
        value=sha(src)
        assert hashes.setdefault(key,value)==value
        return True
    def book(base,sub,label,required,extra=()):
        p=base/sub
        if preview and not (p/'tables.json').is_file():return {}
        stats=read(p/'tables.json')
        if not preview:assert set(stats)==set(required),(label,set(stats))
        for member in ['public-inputs.json','results.csv','tables.json',*extra]:
            link(label+'_'+member.split('.')[0],p/member)
        index=read(p/'public-inputs.json')
        with (p/'results.csv').open('r',encoding='utf8',newline='') as stream:
            n=sum(1 for _ in stream)-1
        for group,rec in stats.items():
            for method,data in rec['results'].items():
                assert data['total']==rec['info']['n'],(group,method)
                assert data['n']==sum(data[k] for k in ('exact','miss','defer','fail','block','noGeom'))
                assert data['n']+data.get('unknown',sum(data.get('negative',{}).values()))==data['total']
                assert data['exact']<=data['near']<=data['exact']+data['miss']
        return dict(count=n,books=len(index),groups=stats)
    follow={}
    for code in ['61','62','63','64','65','66','67','68']:
        link('pf0'+code,D/('test'+code+'.html'))
        link('app0'+code,D/('v0'+code+'.html'))
    for group,base in [('readers',D),('reserve',D/'reserve')]:
        key=group+'_'
        expanded=[]if group=='reserve'else splits+['manuals','manualneg']
        requirements=expanded+['reviews','reviewneg']
        sub='variants-final'if preview and not(base/'variants-current/verified.json').exists()else'variants-current'
        extra=book(base,sub,key+'variants',requirements,('verified.json',))
        if extra:
            assert read(base/sub/'verified.json')['checked']
            for g in requirements:
                if g not in extra['groups']and preview:continue
                seg={'reviews':'review-ledger','reviewneg':'review-ledger','manuals':'supplement','manualneg':'supplement'}.get(g,'ledger')
                filename=base/seg/'tables.json'
                if preview and not filename.exists():continue
                ref=read(filename)[g]['results']
                def norm(m):return {k:v for k,v in m.items()if k!='comparison'}
                for name,z in extra['groups'][g]['results'].items():
                    if name in ref:assert norm(ref[name])==norm(z),(g,name)
        anchors=book(base,'selector/final',key+'selector',(['confirm','short','shortneg','hold']if group=='readers'else[])+['reviews','reviewneg'],('records.json',))
        link(key+'selector_seal',base/'selector/before.json')
        for ver in ('62','63','65','66','68'):link(key+'enrol'+ver,base/('all-before-'+ver+'.json'))
        original={}
        alt=base/'cloner-control/original.json'
        if link(key+'original_cloner',alt):
            for method,files in read(alt).items():
                vals=list(files.values())
                original[method]=dict(books=len(vals),**{t:sum(int(i.get(t) or 0) for i in vals)for t in ('n','written','strict','lf','provided','geometry')})
                assert original[method]['strict']<=original[method]['lf']<=original[method]['geometry']<=original[method]['n']
        for name in ['pf061','pf062','pf063','pf065','pf066','pf068']:
            path=base/'precision-check'/(name+'.json')
            if not link(key+'original_'+name,path):continue
            raw=read(path)
            assert raw['qa']==hashes[name] and raw['plan']==sha(base/'authentic/seal.json')
            vals=list(raw['results'].values())
            count=len(read(base/'open-review/clean-inputs.json'))//2
            if len(vals)<count and preview:continue
            assert len(vals)==count
            original[name]=dict(books=len(vals),**{t:sum(int(z[t])for z in vals)for t in ('n','written','provided','strict','geometry','lf','visible','streams','body','surface')})
        visual={};render={};observed={}
        for split in ['cleanfront','cleandup']:
            dst=base/'glyph-ledger'/split
            if link(key+split+'_glyph',dst/'tables.json'):
                meta=read(dst/'links.json')
                src=base/'native-ledger'/split
                assert meta['inputs']==sha(src/'verified.json') and meta['tables']==sha(src/'tables.json')
                link(key+split+'_visual',dst/'results.csv')
                link(key+split+'_links',dst/'links.json')
                visual[split]=read(dst/'tables.json')
            obs=base/('observed-'+split+'.json')
            if link(key+split+'_proposals',obs):
                x=read(obs)
                if isinstance(x,dict):observed[split]=len(x)
            path=base/'render-final'/(split+'.json')
            if not path.exists() and preview:continue
            result=read(path)
            inputs={k for k,v in read(base/'open-review/clean-inputs.json').items()if v['split']==split}
            required={'cloner','align','gamma','pf060','pf061','pf062','pf063','pf065','pf066','pf068','self'}
            finished=inputs==set(result['cases'])and all(required<=set(v)for v in result['cases'].values())
            if preview and not finished:continue
            assert finished,(group,split)
            link(key+split+'_render',path)
            for name,records in result['cases'].items():
                for method,item in records.items():
                    if method=='self':
                        assert item['ok']and item['sha']==sha(base/'pairs'/name/'new.pdf')
                        continue
                    src='gamma_observed'if method=='gamma'else method
                    prior=read(base/'outputs'/src/name/'run.json')
                    valid=prior.get('ok')and 'raw.pdf'in prior.get('out',{})
                    assert bool(valid)==item['ok'],(name,method)
                    if valid:assert item['sha']==prior['out']['raw.pdf']
            comparison={}
            for who in sorted(set(t for item in result['cases'].values()for t in item)):
                rows=[m[who]for m in result['cases'].values()if m.get(who,{}).get('ok')]
                row=dict(files=len(rows))
                for eng in ('mupdf','pdfium','same_again'):
                    c=sum((Counter(v[eng])for v in rows),Counter())
                    c['peak']=max([v[eng].get('peak',0)for v in rows]+[0])
                    row[eng]=dict(c)
                comparison[who]=row
            if not preview:
                assert {'cloner','align','gamma','pf060','pf061','pf062','pf063','pf065','pf066','pf068','self'}<=set(comparison)
                assert comparison['self']['files']==len(read(base/'open-review/clean-inputs.json'))//2
            render[split]=dict(scale=result['scale'],engine=result['engine'],checks=comparison)
        longer={}
        for mode in ('reviews','reviewneg'):
            folder=base/'reader-time'
            if preview and not(folder/(mode+'-scores.json')).is_file():continue
            label=key+'time_'+mode+'_'
            for name in ('before.json','scores.json','rows.csv'):link(label+name.split('.')[0],folder/(mode+'-'+name))
            plan=read(folder/(mode+'-before.json'))
            receipt=read(folder/(mode+'-scores.json'))
            files=receipt['receipts']
            assert plan['declared']==360 and plan['extended']==1500
            assert set(plan['series'])==set(files)
            assert set(plan['rerun'])=={k for k,v in plan['series'].items()if v.get('error')=='TimeoutExpired'and not v['ok']}
            assert len(plan['rerun'])==receipt['first'] and sum(files[k]['ok']for k in plan['rerun'])==receipt['restored']
            for k,z in files.items():
                if k not in plan['rerun']:assert z['record']==plan['series'][k]['record']
            methods=receipt['results']
            assert set(methods)=={'extended','extended_plain'}
            for label,t in methods.items():
                assert t['n']==sum(t[v]for v in ('exact','miss','defer','fail','block','noGeom'))
                assert t['near']>=t['exact'] and t['near']<=t['exact']+t['miss']
            longer[mode]=dict(results=methods,initial=receipt['first'],restored=receipt['restored'],books=len(files))
        follow[group]=dict(longer=longer,variants=extra,selector=anchors,original=original,visual=visual,render=render,observed=observed)
    for suite,name,prefix in [('fresh','papers','new'),('final50','last','final')]:
        papers=D/suite
        for k in ('chosen','before','registration'):link(prefix+'_'+k,papers/(k+'.json'))
        latest=book(papers,'ledger',prefix,['hold'],('verified.json','contrasts.json'))
        if latest:
            reg=read(papers/'registration.json')
            assert read(papers/'ledger/verified.json')['complete']
            assert reg['registered']==hashes[prefix+'_before']
            assert len(reg['books'])==latest['books']
            extra=book(papers,'selector/final',prefix+'_selector',['hold'],('records.json',))
            assert sum(1 for m in latest['groups']['hold']['results']if m in reg['selection'])==len(reg['selection'])
            latest['selectorRows']=extra['count']
            sample=read(papers/'before.json')
            assert latest['groups']['hold']['info']['positive']==sum(x['n']for x in sample['books'].values())
            if suite=='final50':
                latest['excluded']=len(sample['missing'])
                assert len(sample['books'])+latest['excluded']==50
                assert set(reg['tools'])<=set(latest['groups']['hold']['results'])
                assert reg['apps']['test66.html']==hashes['pf066']
                assert reg['selectorSeal']==sha(papers/'selector/before.json')
                assert latest['groups']['hold']['info']['base']=='pf066'
        follow[name]=latest
    follow['assist']={}
    assisted=D/'final50/oracle'
    if not preview or (assisted/'receipt.json').is_file():
        for p in ('study.json','receipt.json','corrections.csv','session.json','response.json'):
            link('assist_'+p.split('.')[0],assisted/p)
        check=read(assisted/'receipt.json')
        plan=read(assisted/'study.json')
        assert check['measure']==hashes['assist_corrections']
        assert check['study']==hashes['assist_study']
        assert plan['test']==hashes['pf066']and plan['cohort']==hashes['final_registration']
        assert set(check['stats'])=={'gamma','pf066'}
        assert len(check['files'])==len(plan['inputs'])*2
        for name,t in check['stats'].items():
            assert t['total']==sum(i['n']for i in plan['inputs'].values())
            for mode in ['flagged','all']:
                assert t['total']==sum(t.get(mode+'_'+k,0)for k in ['exact','off','missing'])
            if follow['last']:
                scores=follow['last']['groups']['hold']['results']
                first=scores[name+'_all']
                orig=scores['gamma_plain'if name=='gamma'else name]
                assert t['flagged']==orig['n']-orig['exact']-orig['miss']
                assert t['fix']==first['n']-first['exact']
        follow['assist']=check['stats']
    follow['strict']={}
    for name,directory,required in [('readers',D,['confirm','reviews','reviewneg','short','shortneg']),('reserve',D/'reserve',['reviews','reviewneg']),('papers',D/'fresh',['hold']),('last',D/'final50',['hold'])]:
        label=name+'_strict'
        base=directory/'gamma-limit'
        if not link(label+'_before',base/'before.json'):continue
        extra=book(base,'ledger',label,required,('verified.json',))
        if not extra:continue
        plan=read(base/'before.json')
        evidence=read(base/'ledger/verified.json')
        assert plan['settings']==evidence['settings']==dict(relocateMinMatch=100,relocateExactChars=60)
        assert plan['limits']==dict(min_match=1.,exact_chars=60)
        assert evidence['registered']==hashes[label+'_before']
        assert set(plan['inputs'])==set(evidence['runs'])
        assert len(evidence['runs'])==extra['books']
        assert set(required)==set(plan['groups'])
        for g,item in extra['groups'].items():
            assert set(item['results'])=={'strict','strict_plain','strict_all'}
            assert item['info']['n']==sum(v['n']for v in plan['inputs'].values()if v['group']==g)
        follow['strict'][name]=extra
    scans=D/'scans'
    for code in ['chosen','ready','source','edition','before']:
        link('scan_'+code,scans/(code+'.json'))
    follow['scans']={}
    if not preview or (scans/'ledger/verified.json').is_file():
        folder=scans/'ledger'
        for fname in ['tables.json','runs.json','verified.json','results.csv']:
            link('scan_'+fname.split('.')[0],folder/fname)
        checks=read(folder/'verified.json')
        assert checks['plan']==hashes['scan_before'] and checks['complete']
        for code,key in [('runs','runs'),('tables','tables'),('rows','results')]:
            assert checks[code]==hashes['scan_'+key]
        spec=read(scans/'before.json')
        ready=read(scans/'ready.json')
        assert spec['ready']==hashes['scan_ready'] and ready['source']==hashes['scan_source']
        assert read(scans/'source.json')['lock']==hashes['scan_chosen']
        assert spec['apps']['pf066'][1]==hashes['pf066'] and spec['apps']['pf058'][1]==hashes['pf058']
        data=read(folder/'tables.json')
        assert set(data)==set(spec['groups'])
        assert checks['n']==sum(z['n']for z in ready['inputs'].values())*len(spec['methods'])
        assert len(ready['inputs'])==70
        for split,methods in data.items():
            assert set(methods)==set(spec['methods'])
            for tag,row in methods.items():
                assert row['total']==440 and row['eligibleFiles']==14
                assert row['positive']==row['exact']+row['wrong']+row['held']
                assert row['unsafe']<=row['total']-row['positive']
                assert row['full']<=row['exact']
                assert row['total']==sum(row['outcomes'].values())==sum(n for n,b in row['byKind'].values())
                assert row['export']<=row['eligibleFiles']
        follow['scans']=dict(count=checks['n'],groups=data,books=len(ready['inputs']))
    pen=D/'digits'
    for k in ('origin','catalogue','prior','extension63','extension66'):link('ink_'+k,pen/(k+'.json'))
    for split in ('inkfront','inkstress'):
        merged={};actions={};written={}
        for section in ('ledger','extension','latest'):
            tag=split+'_'+section+'_'
            folder=pen/section/split
            if preview and section=='ledger'and not (folder/'tables.json').exists():folder=pen/'preview'/split
            if not link(tag+'tables',folder/'tables.json'):continue
            for fname in ['cases.json','verified.json','results.csv']:link(tag+fname.split('.')[0],folder/fname)
            inc=read(folder/'tables.json')
            cases=read(folder/'cases.json')
            if not preview:
                expected=read(pen/'prior.json')['tools'][split]+['zotero_top','margin11_top']if section=='ledger'else['pf063','pf063_order']if section=='extension'else['pf066','pf066_order']
                assert sorted(expected)==sorted(inc),(split,sorted(expected),sorted(inc))
            assert not(set(merged)&set(inc))
            for k,v in inc.items():
                assert v['n']==3498 and v['known']==(3498 if split=='inkfront'else 1400)
                assert v['n']==v['known']+sum(v['negative'].values())
                assert 0<=v['exact']<=v['position']<=v['attempt']<=v['known']
                assert v['unavailable']+v['withheld']+v['attempt']==v['known']
                assert len(cases[k])==14
                if section!='ledger':
                    rows=[read(pen/'outputs'/k/book/'run.json')for book in cases[k]]
                    actions[k]=dict(books=len(rows),offered=sum(bool(q['stats'].get('offered'))for q in rows),
                        auto=sum(q['stats']['automatic']for q in rows),confirmed=sum(q['stats']['confirmed']for q in rows),choices=sum(q['actions']for q in rows))
                stats=sum((Counter(z['info'])for z in cases[k].values()),Counter())
                written[k]=dict(text=stats['text'],background=stats['background'],boxes=stats['boxes'])
            merged.update(inc)
        follow[split]=dict(methods=merged,actions=actions,integrity=written)
    rem={}
    for name in ['documented-errors','pdfanno','pyneg-original','pyneg-repeat']:
        p=D/'measurement-fix'/(name+'.json')
        if link('rerun_'+name,p):
            if name=='pyneg-repeat':
                data=read(p)
                rem['cloner']=dict(total=len(data),first=sum(x['first']for x in data.values()),last=sum(x['last']for x in data.values()))
            if name=='pdfanno':
                data=read(p)
                rem['pdfanno']=dict(total=len(data),last=sum(x['ok']for x in data.values()))
    follow['environment']=rem
    capacity=D/'capacity-retry'
    follow['repeat']={}
    if not preview or (capacity/'verified.json').is_file():
        for item in ['before.json','capacity-results.json','verified.json']:
            link('capacity2_'+item.split('.')[0],capacity/item)
        check=read(capacity/'verified.json')
        plan=read(capacity/'before.json')
        measurements=read(capacity/'capacity-results.json')
        assert plan['baseline']==sha(D/'capacity-results.json')
        assert plan['extra']['pf065']==hashes['app065']
        assert check['plan']==hashes['capacity2_before'] and check['measures']==hashes['capacity2_capacity-results']
        assert set(plan['cases'])|set(plan['extra'])<=set(measurements)
        assert set(check['methods'])==set(measurements)
        for item,value in check['rows'].items():
            assert measurements[item]['ok']
            key='capacity2_rows_'+item
            link(key,capacity/('capacity-'+item+'-rows.json'))
            assert value==hashes[key]
        details={}
        if 'pages'in check:
            link('capacity2_integrity',capacity/'capacity-integrity.json')
            assert check['pages']==hashes['capacity2_integrity']
            details=read(capacity/'capacity-integrity.json')
        follow['repeat']=dict(tools=measurements,integrity=details)
    return follow
if __name__=='__main__':
    seen={}
    results=scan(seen)
    print(len(seen),list(results))
    for key in ('inkfront','inkstress'):
        for tag,row in results[key]['methods'].items():
            print(key,tag,row['position'],row['exact'],sum(row['placed'].values()),row['failures'])
