"""Extra studies on unchanged public inputs. All public entries are
enumerated, checked against the sealed app and accompanied by row data.
Manual clicks get separate rows and never change automatic recall.
"""
from pathlib import Path
import json,re,sys,csv
from ledger_full import D, read, sha
from collections import Counter
preview='--preview'in sys.argv
def inspect_papers(hashes,preview=preview):
    from ledger_full import splits
    spec={}
    paths={}
    def register(f):
        label=f.relative_to(D).as_posix()
        assert re.fullmatch(r'[\w.-]+(?:/[\w.-]+)*',label)and'..'not in label
        assert f.resolve().is_relative_to(D.resolve())and not f.is_symlink()
        key="record_"+label.replace('/','_')
        assert paths.setdefault(label,key)==key
        assert hashes.setdefault(key,sha(f))==sha(f)
        return hashes[key]
    def rows(f):
        with f.open('r',encoding='utf8',newline='')as io:return sum(1 for _ in csv.reader(io))-1
    for code in range(68,100):
        for head,prefix in [('test','pf0'),('v0','app0')]:
            f=D/(head+str(code)+'.html')
            if preview and not f.exists():continue
            key=prefix+str(code)
            assert hashes.setdefault(key,sha(f))==sha(f)
        proof=D/('build'+str(code)+'.json')
        if proof.exists():
            info=read(proof)
            if 'app' not in info:continue
            assert info['app']==hashes['app0'+str(code)]and info['test']==hashes['pf0'+str(code)]
    totals={}
    def panel(label,kind,source=None,sub='ledger',measure='before.json',with_box=False):
        base=D/(source or label)
        root=base/sub
        if preview and not(root/'verified.json').exists():return
        proof=read(root/'verified.json')
        assert proof['complete']
        assert proof['seal'if kind=='papers'and label not in ('extension','field48','horizon')else'plan']==register(base/measure)
        assert proof['rows']==register(root/'results.csv')and proof['tables']==register(root/'tables.json')
        register(root/'verified.json')
        plan=read(base/measure);table=read(root/'tables.json')
        n=rows(root/'results.csv')
        if kind!='papers':assert proof['n']==n
        if 'runs'in proof:assert proof['runs']==register(root/'runs.json')
        if 'app'in plan:
            assert plan['app']==hashes['app'+plan['method'][2:]]
        if label.startswith(('desk','view83-','view88-')):
            schedule=base/'preflight.json'
            if schedule.is_file():
                register(schedule)
                before=read(schedule)
                assert before['plan']==sha(base/measure)
                assert before['source']==plan['code']['desk.mjs']
                assert before['scheduler']==sha(Path(__file__).parent/'desk_serial.py')
                assert before['runner']==sha(D/'serial-desk.mjs')
                for key,mark in before['previous'].items():
                    assert key in plan['pairs']
                    assert mark==sha(base/'outputs'/plan['method']/key/'run.json')
            cat=plan['source']
            orig=D if cat=='main'else D/cat
            lock='all-before-68.json'if cat=='main'else'registration.json'if cat in ('fresh','final50')else'ready.json'
            if label.startswith(('view83-','view88-')):
                lock='before.json'if cat=='repress'else'registration.json'
                rev='0'+label[4:6]
                assert plan['method']=='pf'+rev and plan['app']==hashes['app'+rev] and cat==label[7:]
                assert all(sha(D/k)==v for k,v in plan['code'].items())
            assert plan['parent']==sha(orig/lock)
            for j,item in plan['pairs'].items():
                assert item['lock']==sha(orig/'pairs'/j/'lock.json')
                assert item['truth']==sha(orig/'pairs'/j/'truth.json')
        if label.startswith('image'):
            assert plan['trial']==sha(D/plan['lab']/'before.json')and plan['ready']==sha(D/plan['lab']/'ready.json')
        if label in ('proof68','press','bindery','searchable','repress'):
            assert register(base/'ready.json')==plan['ready']
            if label=='proof68':assert plan['ready']==sha(D/'scans'/'ready.json')
        if label=='branches':
            assert proof['proof']['stages']==register(base/'ready.json')
        entry=dict(kind=kind,path=root.relative_to(D).as_posix(),plan=(base/measure).relative_to(D).as_posix(),rows=n,groups=table)
        if label.startswith('desk') and (base/'preflight.json').is_file():
            entry['resumed']=len(read(base/'preflight.json')['previous'])
        if label=='searchable':
            adm=read(base/'area-update.json')
            register(base/'area-update.json')
            assert adm['original']==sha(base/'before.json')and adm['old']==plan['code']['scan_overlap.py']
            assert adm['new']==sha(Path(__file__).parent/'scan_overlap.py')
            assert adm['method']==sha(Path(__file__).parent/'searchable_continue.py')
        if label=='repress':
            series=read(base/'source.json')
            meta=read(base/'chosen.json')
            assert read(base/'ready.json')['source']==register(base/'source.json')
            assert series['lock']==register(base/'chosen.json')
            assert set(series['source'])==set(meta['files'])and len(meta['files'])==96
            assert all(hashes[t]==v[1]for t,v in plan['apps'].items())
        if kind=='names':
            report=read(root/'runs.json')
            entry['action']={g:{k:v for k,v in x.items()if k in ('ok','actions','auto','confirmed')}for g,x in report.items()}
        if kind=='scan':
            assert set(table)==set(plan['groups'])
            for g,entries in table.items():
                assert set(entries)==set(plan['methods']),(label,g,set(entries),set(plan['methods']))
                assert len({x['positive']for x in entries.values()})==1
                for name,y in entries.items():
                    assert 0<=y['full']<=y['exact']<=y['positive']<=y['total']
                    assert y['exact']+y['wrong']+y['held']==y['positive']
                    assert y['unsafe']<=y['total']-y['positive']
                    assert y['failedFiles']<=y['eligibleFiles']
            assert sum(x['total']for a in table.values()for x in a.values())==n
            if with_box and ((root/'area.json').is_file()or not preview):
                overlap=read(root/'area.json')
                register(root/'area.json')
                assert overlap['proof']==sha(root/'verified.json')
                assert overlap['rows']==register(root/'area.csv')
                assert overlap['n']==rows(root/'area.csv')
                entry['area']=overlap['tables']
                for g,a in entry['area'].items():
                    for name,y in a.items():
                        ref=table[g][name]
                        assert ref['positive']==y['n']and ref['exact']==y['exact']<=y['area']<=y['page']<=y['n']
        elif kind=='papers':
            register(root/'public-inputs.json')
            if 'earlier'in plan:
                assert plan['earlier']==sha(base/'registration.json')
            else:
                assert label in ('references','hanbook','shelf','extension','field48','horizon','omission','lectures')
                assert proof['locks']==sha(root/'public-inputs.json')
                datafile=base/('before.json'if label in ('extension','field48','horizon')else'inputs.json')
                assert plan['registered']==register(datafile)
                assert plan['selectorSeal']==register(base/'selector/before.json')
                loads=read(datafile)
                locks=read(root/'public-inputs.json')
                assert {k:v['lock']for k,v in locks.items()}==plan['books']
                assert set(proof['scores'])=={(k+'/'+t if label in ('extension','field48','horizon')else t+'/'+k) for k in locks for t in plan['tools']}
                for t,f in plan['bindings'].items():assert plan['apps'][f]==hashes[t]
                if label in ('extension','field48','horizon'):
                    assert proof['contrasts']==register(root/'contrasts.json')
                    entry['contrasts']=read(root/'contrasts.json')
                    assert proof['n']==n and proof['verified']
                    assert plan['paired']==6000
                    assert loads['sample']==register(base/'chosen.json')
                    choices=read(base/'chosen.json')['selected']
                    booked=75 if label=='extension'else 60 if label=='horizon'else 48
                    release='pf083'if label=='extension'else'pf098'if label=='horizon'else'pf094'
                    if label=='field48':
                        assert loads['sample']=='9092123f76c0df34b4a6cc85e230b8e76851242135faa2b624846be8f7f71f87'
                        assert 'pf093'in plan['bindings']and 'pf094'in plan['bindings']
                    if label=='horizon':
                        assert loads['sample']=='9a0a9b4d8b91725f62037a5dae30081302e3a527a136eda5f05d555f940ae4ce'
                        assert set(choices)==set(map(str,range(273,333)))
                        assert set(plan['tools'])=={'pf097','pf098','gamma','margin','margin11','zotero'}
                        assert 'pf097'in plan['bindings']and 'pf098'in plan['bindings']
                    assert len(choices)==booked and len(set(choices.values()))==booked
                    assert len(loads['books'])+len(loads['missing'])==booked
                    assert set(locks)=={k for k,v in loads['books'].items()if v['n']}
                    for k,z in loads['books'].items():
                        assert k=='ar'+str(z['order']) and choices[str(z['order'])]==z['article']
                        if z['n']:assert z['receipt']==locks[k]['lock']and z['n']==locks[k]['size']
                    for f,h in proof['selector'].items():assert sha(base/'selector/final'/f)==h
                    entry['flow']=dict(chosen=booked,missing=len(loads['missing']),received=len(loads['books']),
                           active=len(locks),known=sum(z['size']for z in locks.values()))
                    assert entry['flow']['known']==table['hold']['results'][release]['n']
                elif label=='omission':
                    assert loads['original']==register(base/'chosen.json')
                    chosen=read(base/'chosen.json')
                    rec=chosen['papers']
                    assert len(rec)==225 and len(loads['files'])==57
                    assert len(set(z['article']for z in rec.values()))==225
                    assert sum(y['n']for y in rec.values())==138
                    assert {k for k,v in rec.items()if v['n']}==loads['files'].keys()
                    counts=Counter();reasons=Counter()
                    for k,z in loads['files'].items():
                        assert z['potential']==rec[k]['n']
                        assert z['drawn']==locks.get(k,{}).get('size',0)
                        kinds=z.get('types',{})
                        assert z['potential']==sum(z['reject'].values())+sum(kinds.get(x,0)for x in ('closed','unlinked','missing_quote'))
                        assert sum(kinds.values())==z['drawn']
                        counts.update(kinds);reasons.update(z['reject'])
                    assert counts['intact']+counts['edited']==table['reviews']['results']['pf083']['n']
                    entry['flow']=dict(selected=225,screened=57,potential=138,active=len(locks),counts=dict(counts),excluded=dict(reasons))
                elif label=='lectures':
                    assert loads['original']==register(base/'chosen.json')and loads['copies']==register(base/'editions.json')
                    ed=read(base/'editions.json')
                    assert ed['registered']==loads['original']and len(ed['files'])==35
                    assert set(locks)==set(loads['files'])=={'le%02d'%i for i in range(1,13)}
                    assert all(sha(D/k)==v for k,v in loads['helpers'].items())
                    stats=Counter()
                    for k,v in loads['files'].items():
                        assert v['links']==v['drawn']+sum(v['reject'].values())==12 and v['lock']==locks[k]['lock']
                        assert v['drawn']==locks[k]['size']==sum(v['target'].values())==sum(v['types'].values())
                        assert len(v['versions'])==2 and set(v['versions'])<=set(ed['files'])
                        assert 0<=v['moved']<=v['target'].get('confirmed',0)
                        stats.update(planned=v['links'],drawn=v['drawn'],moved=v['moved'],confirmed=v['target'].get('confirmed',0))
                    assert table['reviews']['results']['pf083']['n']==stats['confirmed']
                    entry['flow']=dict(stats)
                elif label=='shelf':
                    assert loads['original']==register(base/'chosen.json')and loads['copies']==register(base/'editions.json')
                    meta=read(base/'editions.json');choice=read(base/'chosen.json')
                    assert meta['selection']==loads['original']
                    assert len(loads['files'])==9 and loads['files'].keys()==choice['books'].keys()==meta['items'].keys()
                    assert set(locks)=={k for k,c in loads['files'].items()if c['drawn']}
                    flow={};sources=Counter()
                    for k,z in loads['files'].items():
                        source=choice['books'][k]
                        assert [y['address']for y in meta['items'][k]]==[q[0]for q in source['items']]
                        sources.update(y['result']for y in meta['items'][k])
                        if k in locks:
                            assert z['drawn']==locks[k]['size']and z['lock']==locks[k]['lock']
                            assert z['links']==min(z['outline'],64)*2
                            assert z['drawn']+sum(z['reject'].values())==z['links']
                            assert sum(z['target'].values())==z['drawn']
                        flow[k]=dict(series=source['series'],editions=source['editions'],
                            **{field:z[field]for field in ('pages','outline','links','drawn','target','types','verified','absent')if field in z})
                    assert sum(z.get('target',{}).get('confirmed',0)for z in flow.values())==table['reviews']['results']['pf083']['n']
                    entry['flow']=flow;entry['received']=dict(sources)
                elif label=='references':
                    assert loads['original']==register(base/'order.json')and loads['copies']==register(base/'receipts.json')
                    papers=read(base/'order.json')['papers'];receipts=read(base/'receipts.json')
                    assert len(papers)==67 and len(receipts)==134 and loads['files'].keys()==papers.keys()
                    assert all(papers[k]['n']==v['links']for k,v in loads['files'].items())
                    assert sum(p['n']for p in papers.values())==242
                    assert set(k for k,v in loads['files'].items()if v.get('drawn'))==set(locks)
                    stats=Counter();reject=Counter();reply=Counter()
                    for k,v in loads['files'].items():
                        stats[v['state']]+=1
                        reject.update(v.get('reject',{}));reply.update(v.get('target',{}))
                        if k in locks:assert v['drawn']==locks[k]['size']and v['lock']==locks[k]['lock']
                    entry['flow']=dict(status=dict(stats),reject=dict(reject),links=242,target=dict(reply),
                        received=dict(Counter(o['status']for o in receipts.values())))
                    assert reply['confirmed']==table['reviews']['results']['pf078']['n']
                elif label=='hanbook':
                    assert loads['original']==register(base/'order.json')and loads['copies']==register(base/'editions.json')
                    assert len(read(base/'editions.json'))==10 and len(locks)==len(loads['files'])==5
                    assert set(loads['files'])==set(locks)
                    flow={}
                    for k,v in loads['files'].items():
                        assert v['drawn']==locks[k]['size'] and v['lock']==locks[k]['lock']
                        assert v['drawn']+sum(v['reject'].values())==v['links']
                        assert sum(v['target'].values())==v['drawn']
                        flow[k]={z:v[z]for z in ('versions','pages','links','drawn','target','types','verified')}
                    assert sum(v['target']['confirmed']for v in flow.values())==table['reviews']['results']['pf078']['n']
                    entry['flow']=flow
                    bybook={k:{m:[0,0,0,0]for m in table['reviews']['results']}for k in flow}
                    with (root/'results.csv').open(encoding='utf8',newline='')as file:
                        for item in csv.DictReader(file):
                            subkey=item['id'].split('/')[0]
                            row=bybook[subkey][item['method']]
                            if item['unique_page']=='1':
                                row[0]+=int(item['exact'])
                                row[1]+=int(bool(item['prediction'])and item['exact']=='0')
                                row[2]+=1
                            else:row[3]+=bool(item['prediction'])
                    for book,counted in bybook.items():
                        assert all(q[2]==flow[book]['target']['confirmed'] for q in counted.values())
                    entry['books']=bybook
                    other=base/'boxes'
                    if not preview or(other/'verified.json').is_file():
                        stamp=read(other/'verified.json')
                        for file in ('before.json','verified.json','tables.json','results.csv'):register(other/file)
                        assert read(other/'before.json')['plan']==sha(base/'registration.json')
                        assert stamp['plan']==sha(other/'before.json')and stamp['tables']==sha(other/'tables.json')
                        assert stamp['rows']==sha(other/'results.csv')
                        assert len(stamp['logs'])==4*len(locks)
                        for labelset,digest in stamp['logs'].items():
                            part,tool,book=labelset.split('/')
                            assert book in locks and tool in ('zotero','margin11')and part in ('orig','boxes')
                            assert digest==sha((base if part=='orig'else other)/'outputs'/tool/book/'run.json')
                        entry['boxes']=read(other/'tables.json')
                        entry['boxesRows']=rows(other/'results.csv')
                        assert entry['boxesRows']==sum(t['total']for t in entry['boxes'].values())
                        for tag,z in entry['boxes'].items():
                            if not tag.endswith('_boxes'):
                                assert all(z[k]==table['reviews']['results'][tag][k]for k in ('total','n','exact','miss','near','noGeom','unverified'))
                loc=base/'selector/final'
                for file in ('tables.json','records.json','results.csv','public-inputs.json'):register(loc/file)
                items=read(loc/'records.json')
                assert set(items)==set(locks)
                assert all(v==sha(base/'selector'/(k+'.json'))for k,v in items.items())
                subset=read(loc/'public-inputs.json')
                assert subset.keys()==locks.keys()
                assert all(v['reference']==locks[k]['truth']and v['size']==locks[k]['size'] for k,v in subset.items())
                audit=base/'window-audit'
                if label not in ('extension','field48','horizon','omission','lectures')and (not preview or (audit/'audit.json').exists()):
                    for file in ('audit.json','labels.json','plan.json','sealed.json'):register(audit/file)
                    snapshot=read(audit/'audit.json')
                    markers=read(audit/'sealed.json')
                    assert markers['registered']==sha(audit/'plan.json')and markers['items']==sha(audit/'labels.json')
                    assert read(audit/'plan.json')['registration']==sha(base/'registration.json')
                    assert snapshot['seal']==sha(audit/'sealed.json')
                    assert snapshot['sources']==[sha(root/'results.csv'),sha(loc/'results.csv')]
                    entry['window']=dict(counts=markers['counts'],detail=snapshot['methods'])
                entry['locator']=read(loc/'tables.json')
                # A selector stores only the top-level kind. Join its range
                # fingerprint back to the same registered case ID.
                if label in ('shelf','omission','lectures'):
                    bydoc={};strata={};classof={}
                    for tab in [root,loc]:
                        with (tab/'results.csv').open(encoding='utf8',newline='')as stream:
                            for row in csv.DictReader(stream):
                                z=row['method'];item=row['id'];book=item.split('/')[0]
                                if tab==root:assert classof.setdefault(item,row['subclass'])==row['subclass']
                                label2=classof[item]
                                figures=bydoc.setdefault(book,{}).setdefault(z,Counter())
                                group=strata.setdefault(z,{}).setdefault(label2,Counter())
                                for agg in (figures,group):
                                    pos=row['unique_page']=='1';output=bool(row['prediction'])
                                    agg['known']+=pos
                                    agg['unknown']+=not pos
                                    agg['exact']+=row['exact']=='1'
                                    agg['off']+=pos and output and row['exact']=='0'
                                    agg['placed']+=output and not pos
                    for t,fields in {**table['reviews']['results'],**entry['locator']['reviews']['results']}.items():
                        for name,ref in [('exact','exact'),('known','n'),('unknown','unknown'),('off','miss'),('placed','unverified')]:
                            assert sum(c[name]for c in strata[t].values())==sum(v[t][name]for v in bydoc.values())==fields[ref]
                    entry.update(summary=bydoc,strata=strata)
                entry['locatorRows']=rows(loc/'results.csv')
                assert entry['locatorRows']==sum(b['total']for g in entry['locator'].values()for b in g['results'].values())
            assert sum(x['total']for a in table.values()for x in a['results'].values())==n
        elif kind=='technical':
            assert all(x['total']==5 for x in table.values())and n==len(table)*5
        else:
            assert sum(x['total']for a in table.values()for k,x in a.items()if k!='load')==n
            for g,a in table.items():
                sizes={y['total'] for k,y in a.items()if k!='load'}
                assert len(sizes)==1,(label,g)
                if 'load'in a:
                    m=plan['method'];q=a['load']
                    assert a[m]['exact']+q.get('exact',0)==a[m+'_cards']['exact']
                    assert a[m]['miss']+q.get('wrong',0)==a[m+'_cards']['miss']
        spec[label]=entry
        totals[label]=n
    for label in ('proof68','press','bindery','searchable','repress','image69-scans','image70-scans','image69-press','image70-press'):
        panel(label,'scan',with_box=label in ('press','bindery','searchable','repress'))
    for name in ('fresh','final50'):panel(name,'papers',sub='replay-ledger',measure='replay-before.json')
    panel('technical','technical');panel('retest','technical',source='technical',sub='replay')
    if 'retest'in spec:
        b=spec['retest']['groups']
        assert all(b[s]==z for s,z in spec['technical']['groups'].items())
    panel('trace','technical',source='external_case',sub='replay')
    if 'trace'in spec:
        assert sha(D/'external_case/before.json')==sha(D/'technical/before.json')
        z=spec['trace']['groups'];baseline=spec['technical']['groups']
        assert set(z)==set(baseline)|{'pf099','pf099_all','pfprobe','pfprobe_all'}
        assert all(z[k]==v for k,v in baseline.items())
    panel('branches','branch',measure='plan.json')
    panel('names75','names')
    for field in ['press','bindery','scans','main','fresh','final50','branches']:
        panel('desk73-'+field,'scan'if field in ('press','bindery','scans')else'cards')
    panel('desk77-bindery','scan')
    panel('desk82-bindery','scan')
    for field in ['press','bindery','scans','searchable','main','fresh','final50','branches']:
        panel('desk78-'+field,'scan'if field in ('press','bindery','scans','searchable')else'cards')
    panel('names78','names')
    panel('references','papers',measure='registration.json')
    panel('hanbook','papers',measure='registration.json')
    panel('extension','papers',measure='registration.json')
    panel('field48','papers',measure='registration.json')
    panel('horizon','papers',measure='registration.json')
    panel('shelf','papers',measure='registration.json')
    panel('omission','papers',measure='registration.json')
    panel('lectures','papers',measure='registration.json')
    for source in ['lectures','extension','omission']:
        panel('view88-'+source,'cards')
    post=D/'hanbook/post83'
    if 'hanbook'in spec and (not preview or(post/'verified.json').is_file()):
        change=read(post/'before.json');proof=read(post/'verified.json')
        assert proof['complete']and proof['seal']==register(post/'before.json')
        assert change['source']==sha(post.parent/'registration.json')and change['independent']==sha(post.parent/'window-audit/sealed.json')
        assert change['books']==read(post.parent/'registration.json')['books']
        assert set(proof['scores'])=={t+'/'+k for k in change['books']for t in change['bindings']}
        for t,f in change['bindings'].items():assert change['apps'][f]==hashes[t]
        for key,item in [('rows','results.csv'),('secondary','secondary.json'),('tables','tables.json')]:assert proof[key]==register(post/item)
        register(post/'verified.json')
        p=read(post/'tables.json')
        amount=rows(post/'results.csv')
        assert amount==sum(x['total']for x in p['reviews']['results'].values())
        spec['hanbook']['later']=dict(groups=p,rows=amount,**read(post/'secondary.json'))
    from shelf_checks import conflicting,repeats
    def registered_bytes(label):
        assert label in paths,label
        return (D/label).read_bytes()
    for field in ['repress','references','shelf']:
        panel('view83-'+field,'scan'if field=='repress'else 'cards')
    for group in ['shelf','hanbook','references']:
        if group not in spec:continue
        p=spec[group]
        if 'window'in p:
            p['disputed']=conflicting(registered_bytes,group,'later'in p)
    if 'shelf'in spec:
        for n in ['detached/tables.json','detached/prior.json','selector/transport.json','selector/transport-proof.json']:
            register(D/'shelf'/n)
        receipt=read(D/'shelf/detached/prior.json')
        assert all(sha(D/k)==v for k,v in receipt['code'].items())
        for tool,v in read(D/'shelf/detached/tables.json')['runs'].items():
            stem=D/'shelf/detached/outputs'/tool/'sh01'
            if not(stem/'run.json').exists():stem=D/'shelf/detached/outputs'/tool
            assert sha(stem/'run.json')==v['status']
            assert all(sha(stem/k)==h for k,h in read(stem/'run.json')['out'].items())
        pipe=read(D/'shelf/selector/transport.json')
        assert pipe['runner']==sha(D/'shelf_chunks.py')and pipe['trial']==sha(D/'hypo_large.mjs')
        assert read(D/'shelf/selector/transport-proof.json')['reference']==sha(D/'shelf/selector/sh00.json')
        spec['shelf']['retest']=repeats(registered_bytes,hashes)
    printed={}
    surface=D/'posted'
    if not preview or(surface/'verified.json').exists():
        from plate_numbers import metrics as count_plates
        for f in ['plan.json','arch.json','second.json','scores.json','verified.json']:register(surface/f)
        detail=read(surface/'scores.json')
        protocol=read(surface/'arch.json')
        assert detail['trial']==sha(surface/'arch.json')and detail['citations']==sha(surface/'plan.json')
        assert detail['qa']==protocol['reader']==hashes['pf086']
        assert detail['release']==protocol['release']==hashes['app086']
        assert protocol['plan']==sha(surface/'second.json')
        assert detail['code']==protocol['code']and all(sha(D/f)==h for f,h in detail['code'].items())
        assert detail['catalogue']==sha(surface/'catalogue.json')
        assert detail['tools']==sha(surface/'support/lock.json')
        assert detail['calculator']==sha(D/'plate_numbers.py')and detail['packing']==sha(D/'plate_results.py')
        proof=read(surface/'verified.json')
        printed=count_plates(detail)
        assert proof==dict(source=sha(surface/'scores.json'),**printed)
    reviews={}
    if printed:
        from readback_checks import reviews as recount
        parts=[]
        for slug in ['after88','flip88','check-view89','repeat90-direct','repeat90-reverse','repeat90-mixed']:
            proof=surface/(slug+'-scores.json')
            if preview and not proof.is_file():continue
            lock=surface/(slug+'.json')
            register(proof);register(lock)
            start=read(lock)
            assert all(sha(D/k)==v for k,v in start['code'].items())
            for name,group in read(proof)['results'].items():
                for key,row in group.items():
                    assert row['receipt']==sha(surface/name/(key+'.json'))
                    if slug=='repeat90-mixed':assert row==read(surface/name/(key+'.measurement'))
                    else:assert row['graded']==sha(surface/name/(key+'.measurement'))
                    if row['output']:assert row['output']==sha(surface/name/(key+'.pdf'))
            parts.append(slug)
        reviews=recount(registered_bytes,hashes,parts)
    hands={}
    pens=D/'facsimile'
    if not preview or (pens/'ledger/mixed/tables.json').is_file():
        test=read(pens/'prior.json')
        register(pens/'prior.json')
        assert test['catalogue']==register(pens/'catalogue.json')
        assert test['registered']==register(pens/'registered.json')
        assert all(hashes[k]==v for k,v in test['apps'].items())
        assert set(test['groups'])=={'editor','reprint','unpacked','reduced','mixed','stationary'}
        for split in test['groups']:
            sub=pens/'ledger'/split
            for k in ('results.csv','cases.json','tables.json','verified.json'):register(sub/k)
            metrics=read(sub/'tables.json')
            stamps=read(sub/'verified.json')
            runs=read(sub/'cases.json')
            assert set(metrics)==set(test['tools'])|{'zotero_top','margin11_top'}
            assert all(m['n']==test['work'][split]['marks']for m in metrics.values())
            assert rows(sub/'results.csv')==sum(m['n']for m in metrics.values())
            assert len(stamps)==len(test['tools'])*test['work'][split]['books']
            assert all(sha(pens/'outputs'/name/'run.json')==x for name,x in stamps.items())
            checks={}
            for m,x in metrics.items():
                assert x['known']+sum(x['negative'].values())==x['n']
                assert x['exact']<=x['position']<=x['attempt']<=x['known']
                checks[m]={k:sum(o['info'].get(k,0)for o in runs[m].values()) for k in ('boxes','text','background')}
            hands[split]=dict(summary=metrics,checks=checks,source=test['work'][split])
    base=D/'extras/ranges'
    ranges={}
    if (base/'checked.json').exists()or not preview:
        ref=read(base/'checked.json')
        assert ref['cases']==register(base/'positions.csv')
        assert ref['report']==register(base/'tables.json')
        assert ref['plan']==register(base/'registration.json')
        assert ref['records']==rows(base/'positions.csv')
        register(base/'checked.json')
        ranges=read(base/'tables.json')
    # The raw FreeText cases have non-text fields and deliberately ambiguous
    # targets. Do not fold them into the character-selection table.
    stationery={}
    folder=D/'stationery'
    if not preview or (folder/'scores.json').is_file():
        prior=read(folder/'prior.json')
        matched=read(folder/'scores.json')
        files=read(folder/'inputs.json')
        assert register(folder/'prior.json')==matched['seal']
        assert register(folder/'inputs.json')==prior['inputs'] and len(files)==28
        assert prior['apps']=={x:hashes[x]for x in ['pf083','pf084']}
        assert not matched['missing']and set(matched['rows'])==set(files)
        register(folder/'scores.json')
        for name,item in files.items():
            assert prior['books'][name]==sha(folder/'pairs'/name/'lock.json')
            assert read(folder/'pairs'/name/'lock.json')==item
            assert item['personal']is False and not item['changed_background']
            for t in prior['tools']:
                d=folder/'outputs'/t/name
                proof=read(d/'run.json')
                assert proof['input_sha256']==item['input_sha256']and proof['tool']==t
                assert all(sha(d/p)==v for p,v in proof['out'].items())
        stationery=dict(tally=matched['tally'],methods=prior['tools'],docs=len(files),
                        records=sum(len(v)for v in matched['rows'].values()))
    # All second-pass numbers stay in their own tables. Rechecks reuse
    # the original PDFs, scripts are generated controls, and the amended
    # duplicate test refers to the five original public subjects.
    supplementary={}
    for key,count in [('recheck85',28),('type-twins',5),('type-study',16)]:
        stage=D/key
        if preview and not (stage/'scores.json').is_file():continue
        source=folder if key=='recheck85'else stage
        seal=read(stage/'seal.json');detail=read(stage/'scores.json')
        assert register(folder/'prior.json')==seal['prior']
        assert register(source/'inputs.json')==seal['study']
        assert register(stage/'seal.json')==detail['seal']
        assert seal['app']==hashes['pf085']
        assert seal['plan']==sha(D/'type-study.md')and seal['code']==sha(D/'box_repeat.py')
        register(stage/'scores.json')
        cases=read(source/'inputs.json')
        assert not detail['missing']and set(detail['rows'])==set(cases)and len(cases)==count
        for name,item in cases.items():
            assert not item['personal']and not item['changed_background']
            assert read(source/'pairs'/name/'lock.json')==item
            for tag in seal['tags']:
                path=source/'outputs'/tag/name
                proof=read(path/'run.json')
                assert proof['input_sha256']==item['input_sha256']and proof['tool']==tag
                assert all(sha(path/p)==v for p,v in proof['out'].items())
        supplementary[key]=dict(methods=seal['tags'],tally=detail['tally'],docs=len(cases),
                                 records=sum(len(x)for x in detail['rows'].values()))
    from field_checks import bundles,field_report
    for tag,group in bundles().items():
        if preview and not all((D/path).is_file()for path in group):continue
        for label in group:register(D/label)
    fields=field_report(registered_bytes,hashes,paths,preview)
    return dict(fields=fields,panels=spec,printed=printed,rechecks=reviews,ranges=ranges,hands=hands,index=paths,stationery=stationery,supplementary=supplementary)
if __name__=='__main__':
    pins={};v=inspect_papers(pins)
    print('cases',len(v['panels']),len(pins),'files',len(v['index']))
    for t,b in v['panels'].items():print(t,b['rows'])
