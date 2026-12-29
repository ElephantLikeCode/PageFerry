"""Checks shared by the publisher and the portable offline verifier.
This file operates only on signed counts and numerical rows. It cannot
open a user PDF, run a matcher, change assignments or fetch the internet.
"""
from collections import Counter,defaultdict
import re,json,csv,io,hashlib

def require(ok,tag):
    if not ok:raise ValueError("Public transfer records "+str(tag))
def total(v):return sum(v.values())
def digest(b):return hashlib.sha256(b).hexdigest()
def hex64(s):return isinstance(s,str)and re.fullmatch(r'[0-9a-f]{64}',s)
def counters(rows):
    out=Counter()
    for r in rows:out.update(r)
    return dict(out)
def tidy(d):return {k:dict(v)for k,v in d.items()}

BOOKS=('stationary','wider','scaled','direct','print','mixed')
SETS=('same','reverse','inset','quarter','mixed')
READER=('native','edition','ordinary')
POST=('89','91','93','97','98','99')
COMPARE=('pf091','cloner','fixed','align','exactmap','maforn','gamma','unique','suni','ranges','pf092')
REPAIRED=('align','cloner','exactmap','ranges','maforn','pf092')
def bundles():
    groups={'collections':['copies/'+s+'.json'for s in ['selection','before','read-all','new-all','paper-all','full','canvas',
          'canvas-scores','canvas90','canvas90-scores']]+['copies/'+s+'/registered.json'for s in READER],
      'wrappers':['copies/wrappers.json'],
      'pen96':['copies/'+k+'.json'for k in ['canvas96','canvas96-scores','wrappers96']],
      'wide':['wide/'+k+'.json'for k in ['registered','catalogue','prior']]+[
       'wide/ledger/'+s+'/'+k for s in BOOKS for k in ['cases.json','tables.json','verified.json','results.csv']]}
    for category in READER:groups[category]=['copies/'+category+'/results.json']
    for ver in POST:
        groups['after'+ver]=['copies/after'+ver+'/'+s+'.json'for s in ['pinned','results']]
        groups['lens'+ver]=['copies/lens'+ver+'/'+s+'.json'for s in ['registered','scores']]
    groups['two-text']=['copies/two-text/'+k+'.json'for k in ['protocol','scores','joint']]
    prefix='draught/distinct/'
    groups['drawings']=['draught/website.json','draught/selection.json']+[prefix+k+'.json'for k in [
        'manifest','prepared','pf092','scores/definition','equivalent/plan','equivalent/pinned']]
    for mode in COMPARE:groups['figure-'+mode]=[prefix+'scores/'+mode+'-all.json']
    for mode in REPAIRED:groups['compat-'+mode]=[prefix+'equivalent/scores/'+mode+'.json']
    groups['manuals']=['python-manuals/'+q for q in ['criteria.json','page_separator.json','inputs.json','registration.json','public/book.json','public/results.csv']]
    groups['manuals-long']=['python-manuals/long-wait/'+k for k in ('plan.json','book.json','results.csv')]
    groups['chapters']=['python-chapters/'+q for q in ['criteria.json','inputs.json','registration.json','public/book.json','public/results.csv']]
    for name in ('manuals','chapters'):
        groups[name+'-width']=['python-'+name+'/width/'+k for k in ['plan.json','proof.json','observed.csv']]
        groups[name+'-supplement']=['python-'+name+'/'+s+'/'+q for s in (['activation','guarded']if name=='manuals'else['guarded'])
                  for q in ['plan.json','book.json','results.csv']]
    groups['library']=['library/'+k+'.json'for k in ('selected','received','inspect','targets','catalog-copy','register','public')]
    groups['paper-collection']=['supplement-sheets/'+k+'.json'for k in ('selected','received','inspect','targets','catalog-copy','register','public','preflight','implementation')]
    groups['locator-page']=['flux-check/'+k for k in ('locked.json','rows.csv','proof.json')]
    groups['review-both']=['review40/'+k for k in ('study.json','corrections.csv','receipt.json','gamma-history.json','pf099-history.json')]
    groups['review-replay']=['role_rechecks/before.json','role_rechecks/audit.json']
    groups['drawing-render']=['editionE/tests/'+k+'.json'for k in ('controls','renders','detached')]
    groups['shape-retry']=['supplement-sheets/retry/'+k+'.json'for k in ('rules','plan','results')]
    groups['library-retry']=['library/retry/'+k+'.json'for k in ('rules','plan','results')]
    groups['retries']=['supplement/cloner.json','supplement/gamma.json']
    groups['companion']=['companion/types.json']
    groups['passage-version']=['paragraphD/experiment.json']
    for part in ['bind40','remit']:
        groups[part]=[part+'/'+k for k in ['before.json','registration.json','selector/before.json','ledger/tables.json',
          'ledger/verified.json','ledger/public-inputs.json','ledger/results.csv','ledger/contrasts.json','selector/final/public-inputs.json',
          'selector/final/records.json','selector/final/results.csv','selector/final/tables.json']+(['chosen.json']if part=='bind40'else[])]
    for folder in ('library','supplement-sheets'):
        groups[folder+'-recovery']=[folder+'/recovery/'+k+'.json'for k in ('before','finish')]
        groups[folder+'-null']=[folder+'/null-reference/'+k+'.json'for k in ('plan','outcomes')]
    groups['spelling']=[k+'/'+n+'.json'for k in ('englishA','englishB')for n in ('experiment','english_smoke','english_compounds')]+[
        'word-development/'+j+'.json'for j in ('assessment','paired','pf099','pfwordA','pfwordB')]
    groups['proceedings']=['acl-catalog.json']+['proceedings/'+k+'.json'for k in ('selection','received','inputs','combined','reference',
        'delimiter/plan','delimiter/ac21','delimiter/ac22','delimiter/ac24','delimiter/ac25','delimiter/ac33','delimiter/ac36',
        'registration','selector/before','public/ledger','separate/plan','separate-r2/plan','separate-r2/results',
        'blind/protocol','blind/index','blind/order','blind/decisions')]+['proceedings/public/positions.csv']
    groups['proceedings-width']=['proceedings/sensitivity/'+k for k in ('criteria.json','review.json','judgment.json','ranges.csv','receipt.json')]
    groups['policy-plan']=['policy-study.json']
    groups['clean-plan']=['clean-pages/study.json']
    groups['guard-plan']=['guard-study.json']
    groups['guard-cues']=['guard-cues/'+k+'.json'for k in ('plan','run','verified')]
    groups['chart-post']=['plate-packets/post.json']
    groups['chart-repeat']=['plate-packets/guard.json']
    groups['plate-plan']=['plate-study.json']
    groups['plate-cues']=['plate-cues/'+k+'.json'for k in ('plan','run','verified')]
    for mode in ('desk-fixtures','desk-renewed'):groups[mode]=[mode+'/plan.json',mode+'/summary.json']
    groups['desk-packets']=['desk-notes-v2/plan.json','desk-notes-v2/summary.json']
    groups['plates-grid']=['plate-packets/results.json']
    groups['print-plan']=['print-study.json']
    groups['print-cues']=['print-cues/'+k+'.json'for k in ('plan','run','verified')]
    groups['print-view']=['print-paired/'+k+'.json'for k in ('study','results')]
    groups['print-fresh']=['print-holdout/'+k+'.json'for k in ('inputs','study','results')]
    groups['guide-sight']=['guides-cn/second-sight/'+k+'.json'for k in ('plan','screens','decisions')]
    groups['new-workspace']=['zotero-study/different-workspace/'+k+'.json'for k in ('plan','checked')]
    groups['guard-text']=['guard-text/'+s+'.json'for s in ('roster','verified')]
    for name in ('letters-text','proof-text','proof-external'):
        groups[name]=[name+'/'+s+'.json'for s in ('roster','verified')]
    groups['type-grid']=['letters-controls/'+s+'.json'for s in ('reference','combined','registration','selector/before','public/ledger')]+['letters-controls/public/positions.csv']
    for name in ('world-reprints','world-supplement','world-follow'):
        series=['selection','versions','received','reference','combined','registration','selector/before','public/ledger']
        if name=='world-supplement':series.append('validated')
        groups[name]=[name+'/'+k+'.json'for k in series]+[name+'/public/positions.csv']
        groups[name+'-check']=[name+'/sight/'+k+'.json'for k in ['plan','screens','decisions','cross','characters']]
    groups['doc-worker']=['zotero-study/'+k+'.json'for k in ('inputs','study','results')]
    groups['retention']=['retention/protocol.json']
    groups['form-plan']=['form-study.json','editionE/experiment.json','routeE/experiment.json']
    for name in ['library','supplement-sheets']:
        groups['guard-'+name]=[name+'/guard-follow/comparison.json']
        groups['plate-'+name]=[name+'/plate-follow/comparison.json']
        groups['print-'+name]=[name+'/print-follow/comparison.json']
        groups['policy-'+name]=[name+'/policy-follow/comparison.json']
        groups['form-'+name]=[name+'/mount-follow/comparison.json']
    groups['reader-policy']=['reader-study-B/'+k+'.json'for k in ('plan','run','verified')]
    groups['physical-pages']=['physical02/'+k+'.json'for k in ('conditions','base','form','checked','paint')]
    groups['guides']=['guides-cn/'+k+'.json'for k in ('selection','reference','received','combined','registration',
        'selector/before','comparison/han','comparison/design','comparison/screen','comparison/checked','public/ledger')]+['guides-cn/public/positions.csv']
    groups['surfaces']=['surfaces/design.json']+['inset-issues/'+name+'-pf099/observed.json'for name in ('library','supplement-sheets')]
    for name in ('library','supplement-sheets'):
        for series in ('first','later'):
            groups['clean-'+name+'-'+series]=['clean-pages/'+name+'-'+series+'/verified.json']
            groups['fields-'+name+'-'+series]=['retention/'+name+'-'+series+'/outcome.json']
            groups['surfaces-'+name+'-'+series]=['surfaces/'+name+'-'+series+'/verified.json']
    for label,root in [('annual','annual/'),('editions','checked/'),('follow','follow/')]:
        groups[label]=[root+k+'.json'for k in ('selection','reference','combined','registration','selector/before','public/ledger',
          'decoder/before','decoder/all','second/plan','second/index','second/review','second/audit')]+[root+'public/positions.csv',root+'second/reader.csv']
    groups['editions']+=['checked/'+k+'.json'for k in ('entry','initial','amend','decisions')]
    groups['follow']+=['follow/'+k+'.json'for k in ('entry','decisions')]
    groups['label-audit']=['keys-check/'+k+'.json'for k in ('plan','annual','checked','follow')]
    groups['delayed']=['annual-delay/'+k+'.json'for k in ('before','cc00','ec00')]
    groups['pages-sample']=['pages-sample/'+k+'.json'for k in ('before','after')]
    groups['span-control']=['span-controls/'+k+'.json'for k in ('before','pfproof','pfseries','pfpages','gamma')]
    groups['span-replay']=['span-open/'+k+'.json'for k in ('before','after')]
    groups['issued']=['serial-controls/'+k+'.json'for k in ('before','pfproof','pfseries','gamma')]
    groups['rerun-annual']=['serial-open/'+k+'.json'for k in ('before','after')]
    groups['numbered-footers']=['folio-check/'+k+'.json'for k in ('roster','verified','counter-extra')]
    return groups

def handout(raw,hashes):
    rd=lambda file:json.loads(raw('wide/'+file+'.json'))
    plan=rd('prior')
    require(plan['registered']==digest(raw('wide/registered.json'))and plan['catalogue']==digest(raw('wide/catalogue.json')),'print set')
    require(plan['apps']=={k:hashes[k]for k in ['pf086','pf087']},'print builds')
    require(list(BOOKS)==plan['groups']and len(rd('catalogue'))==66,'print cases')
    pack={}
    for s in BOOKS:
        prefix='ledger/'+s+'/'
        counts=plan['work'][s]
        require(counts==dict(marks=1364,books=11,vertices=74592,strokes=1854),'printing denominators')
        rows=csv.DictReader(io.StringIO(raw('wide/'+prefix+'results.csv').decode('utf8')))
        table=rd(prefix+'tables');cases=rd(prefix+'cases');receipts=rd(prefix+'verified')
        require(set(cases)==set(table)==set(plan['tools'])|{'zotero_top','margin11_top','map','map_box','map_manual'},s)
        require(len(receipts)==110 and all(map(hex64,receipts.values())),s)
        batches=defaultdict(list)
        for r in rows:batches[r['method']].append(r)
        require(set(batches)==set(table),s)
        meta={}
        for tag,group in batches.items():
            v=table[tag]
            take=[r for r in group if r['truth']=='keep']
            neg=[r for r in group if r['truth']!='keep']
            want=dict(n=len(group),known=len(take),records=sum(int(r['written'])for r in group),
                 attempt=sum(int(r['written'])>0 for r in take),reasons=dict(Counter(r['state']for r in take)),
                 withheld=sum(r['state']=='defer'for r in take),negative=dict(Counter(r['truth']for r in neg)),
                 placed=dict(Counter(r['truth']for r in neg if int(r['written']))),
                 unavailable=sum(int(r['failed'])for r in take),failedNegative=sum(int(r['failed'])for r in neg))
            require(v['n']==len({r['id']for r in group})==counts['marks'],tag)
            require(all(sum(int(r[k])for r in group)==counts[k]for k in ['vertices','strokes']),tag)
            for col in ['position','exact','color','visible','width','rect','hasAP','strict']:
                want[col]=sum(int(r[col])for r in take)
            data=list(cases[tag].values())
            require(len(data)==counts['books'],tag)
            want.update(objects=sum(r['objects']for r in data),extra=sum(r['extras']for r in data),
                files=sum(r['wrote']for r in data),failures=sum(not r['ok']for r in data),
                oracle=tag.startswith('map'),plugin=tag.startswith(('map','zotero','margin11')))
            require(all(v[k]==n for k,n in want.items()),(s,tag))
            require(v['exact']<=v['position']<=v['attempt']<=v['known'],(tag,'position'))
            want['intact']={k:sum(r['info'].get(k,0)for r in data)for k in ['boxes','text','background']}
            meta[tag]=want
        pack[s]=dict(cases=counts,tools=meta)
    return pack


def native_rows(plan,items,label=None):
    tab=defaultdict(lambda:defaultdict(Counter))
    require(set(items)==set(plan['cases']),'reader matrix')
    for k,v in items.items():
        j=plan['cases'][k]
        require(all(v[m]==j[m]for m in ['mode','source','inspect','n']),k)
        s=v['truth'];m=j['n']
        require(bool(m)==bool(s),k)
        if s:
            require(s['n']==m==total(s['all'])==sum(total(s[c])for c in ('known','unknown','double','drop')),k)
            require(total(s['known'])==total(s['geometry'])+total(s['added']),k)
            if not s['cited']:require(not s['unknown'],k)
        methods={label}if label else set(j['tools'])
        expected=set(methods)
        if not label:expected.update(x+'_all'for x in methods if x in plan['packs'])
        require(set(v['rows'])==expected,('tools',k))
        for t,w in v['rows'].items():
            require(w['method']==t.removesuffix('_all')and hex64(w['run'])and w['seconds']>=0,k)
            require(w['file']==None or hex64(w['file']),k)
            require(type(w['provided'])is int and w['provided']>=0 and (w['written']or not w['provided']),k)
            stats=tab[j['mode']][t]
            stats.update(inputs=1,marks=m,outputs=int(w['written']),provided=w['provided'],
                failed=int(w['status']!='ok'or bool(w['badFile'])),
                body=int(bool(w.get('restored')if s else w.get('integrity'))),raster=int(bool(w.get('integrity'))))
            if s:
                require(all(type(val)is int and val>=0 for f in ['accept','strict','lf','geometry','glyph','visible','copied','providedBy']for val in w[f].values()),k)
                require(w['provided']==total(w['providedBy'])==total(w['accept'])+total(w['copied'])+w['other'],k)
                require(w['other']>=0 and total(w['visible'])<=total(w['strict'])<=total(w['lf'])<=total(w['geometry']),k)
                require(max(total(w['glyph']),total(w['strict']))<=total(w['accept'])<=total(s['known']),k)
                require(total(w['geometry'])<=total(s['geometry']),k)
                stats.update(unpaired=w['other'],appearance=s['appearance'])
                for item,fields in [(s,['known','double','drop','unknown','added']),(w,['strict','lf','geometry','visible','glyph','accept','copied'])]:
                    for field in fields:stats[field]+=total(item[field])
    return {mode:tidy(rows)for mode,rows in tab.items()}

def collection(raw,hashes,active):
    rd=lambda n:json.loads(raw('copies/'+n+'.json'))
    sha=lambda n:digest(raw('copies/'+n+'.json'))
    sel=rd('selection');old=rd('read-all');basis=rd('before');src=rd('full')
    require(sha('selection')==basis['selection']=='f7d879171c9b487d172d372e9cc7f3b53adc5e1394cb047a19fcbf1ced77148c','public selection')
    require(basis['read']==sha('read-all')and src['before']==sha('before'),'reading source')
    require(src['paper']==sha('paper-all')and src['new']==sha('new-all'),'reference files')
    require(len(old)==50 and set(old)==set(sel['files'])and sum(z['n']for z in old.values())==667,'copies')
    require(all(v['url']==sel['files'][k]['url']and v['size']==sel['files'][k]['size'] for k,v in old.items()),'copy inputs')
    copies={k:sum(v['marks'].values())for k,v in old.items()if v['marks']}
    require(set(copies)==set(basis['groups'])and len(copies)==4 and total(copies)==622,'annotation layers')
    inputs={c:rd(c+'/registered')for c in READER}
    for k,n in [('native',16),('edition',4),('ordinary',32)]:
        p=inputs[k]
        require(len(p['cases'])==n and p['source']==sha('before'if k=='native'else'full'),k)
        for code,h in p['packs'].items():
            if code!='pf058':require(h==hashes[code],code)
        for key,j in p['cases'].items():
            require(j['inputs'][0]==old[j['source']]['sha256']and j['n']==copies.get(j['source'],0),key)
            if k!='native':
                pair=src['editions'][key]
                require(not pair['exclude']and [pair['source'],pair['target']]==j['inputs'],key)
            else:require(j['mode']in ['stationary','cover','reverse','mixed'],key)
    out=dict(docs=len(old),pages=sum(v['n']for v in old.values()),pool=sum(v['count']for v in sel['records'].values()),
        counts=copies,inventory={u:dict(found=v['count'],picked=len(v['sample']))for u,v in sel['records'].items()},
        overlap={k:len(v)for k,v in basis['overlap'].items()},views={},follow={},lens={})
    out['layers']=layers(rd,sha,hashes,active,src)
    main={}
    for scope,p in inputs.items():
        if scope not in active:continue
        batch=rd(scope+'/results')
        require(batch['before']==sha(scope+'/registered')and hex64(batch['judge']),scope)
        items=batch['items'];main[scope]=items
        table=native_rows(p,items)
        require(table==batch['summary'],scope)
        out['views'][scope]=table
    for ver in POST:
        key='after'+ver
        if key not in active:continue
        method='pf0'+ver;plan=rd(key+'/pinned');v=rd(key+'/results')
        require(plan['reader']==hashes[method]and plan['version']==ver and plan['trials']==3,method)
        require(sha(key+'/pinned')==v['lock']and set(v['items'])=={'pass1','pass2','pass3'},method)
        out['follow'][method]={}
        for name,pack in v['items'].items():
            full={}
            require(set(pack)=={'edition','native'},method)
            for scope,items in pack.items():
                require(plan['panels'][scope]==sha(scope+'/registered'),method)
                tables=native_rows(inputs[scope],items,method)
                if scope in main:
                    require(all(w['truth']==main[scope][k]['truth']for k,w in items.items()),method)
                for suffix,t in tables.items():full[suffix]=t[method]
            out['follow'][method][name]=full
        if 'lens'+ver not in active:continue
        lens='lens'+ver
        proof=rd(lens+'/registered');detail=rd(lens+'/scores')
        require(sha(lens+'/registered')==detail['lock']and proof['sources'][method]==v['lock'],lens)
        t=defaultdict(lambda:defaultdict(Counter))
        require(set(detail['trials'])=={'edition','native'},lens)
        for scope,jobs in detail['trials'].items():
            require(scope in main and proof['sources'][scope]==sha(scope+'/registered'),scope)
            require(set(jobs)==set(main[scope]),scope)
            for name,test in jobs.items():
                orig=main[scope][name]
                require(test['truth']==orig['truth']and test['n']==orig['n']and test['mode']==orig['mode'],name)
                require(set(test['labels'])==set(proof['jobs'][scope][name]),name)
                for tag,x in test['labels'].items():
                    r=(v['items']['pass1'][scope][name]if tag==method else orig)['rows'][tag]
                    require(x['run']==r['run']and x['pdf']==r['file']and x['status']==r['status'],tag)
                    a=x['result']
                    require(a['all']==r['accept']and a['read']==r['providedBy']and a['duplicate']==r['copied'],tag)
                    nums=[total(a[q])for q in ['all','without','breaks','geometry']]
                    require(nums==sorted(nums)and nums[-1]<=total(orig['truth']['known']),tag)
                    t[test['mode']][tag].update({k:total(y)for k,y in a.items()})
        out['lens'][method]={k:tidy(z)for k,z in t.items()}
    if 'two-text'in active:
        out['two']=two_text(rd,sha,main,inputs,active)
    return out

def two_text(rd,sha,main,inputs,active):
    label='two-text/'
    p=rd(label+'protocol');s=rd(label+'scores');j=rd(label+'joint')
    require(p['docs']==sha('edition/registered')and s['lock']==sha(label+'protocol')and j['checks']==sha(label+'scores'),label)
    require(p['plan']=='3beb58510aade3751caf8a604588a71f36d9f0421b4b3592c548ce1f50c62ffd'and
        hex64(p['script'])and hex64(j['script']),'second pass')
    require(j['labels']==['strict','text','author','place'],'metadata sequence')
    case=[(k,x)for k,x in inputs['edition']['cases'].items()if x['mode']=='new']
    require(len(case)==1,'revision audit')
    k,x=case[0]
    require(x['inputs']==p['input']and x['n']==p['n']==207,'inputs')
    require(set(p['methods'])==set(s['results'])==set(j['matrix'])==set(x['tools']+['pf0'+v for v in ('89','91','93')]),'full comparison')
    c=p['rechecked'];d=j['counts']
    require(p['known']==d['strict']==67 and c['total']==sum(q for name,q in c.items()if name!='total'),'overlap')
    require(c['windowOld']+c['quoteOld']<=67 and min(c.values())>=0,'reference')
    require(d==dict(strict=67,extended=67+c['windowNew'],joined=67+c['windowNew']+c['quoteNew'],dual=c['total'])
        and max(d.values())<=x['n'],'additional proof')
    for t,w in s['results'].items():
        tag='after'+t[3:]
        a=rd(tag+'/results')['items']['pass1']['edition'][k]if tag in active else main.get('edition',{}).get(k)if t in x['tools']else None
        require(hex64(w['run'])and(w['raw']==None or hex64(w['raw'])),t)
        if a:
            g=a['rows'][t]
            require(w['run']==g['run']and w['raw']==g['file']and w['provided']==g['provided'],t)
            require(j['matrix'][t]['strict'][0]==total(g['accept'])and total(a['truth']['known'])==d['strict'],t)
        for q,n in c.items():
            i,u=w[q];require(0<=i<=u<=min(n,w['provided']),t+' two extractors')
        info=j['matrix'][t]
        require(set(info)==set(d)and info['dual'][::3]==w['total'],t)
        for q,n in d.items():
            i,m,h,u=info[q];require(0<=i<=min(m,h)<=max(m,h)<=u<=min(n,w['provided']),q)
        for i in range(4):
            require(info['strict'][i]<=info['extended'][i]<=info['joined'][i],t+' support')
    return dict(gates=c,counts=d,table=j['matrix'])

def layers(rd,sha,hashes,active,src):
    cards={key:v for key,v in src['editions'].items()if not v['native']and not v['exclude']}
    require(len(cards)==42,'flat reading pairs')
    summary={};runs={};compare={}
    sequence=[('pf088','canvas'),('pf090','canvas90')]
    if 'pen96'in active:
        require('wrappers'in active,'supplement needs original')
        sequence.append(('pf096','canvas96'))
    for tag,prefix in sequence:
        plan=rd(prefix);s=rd(prefix+'-scores');logs=s['records'];runs[tag]=logs
        require(s['before']==sha(prefix)and plan['reader']==hashes[tag]and plan['full']==sha('full'),tag)
        require(plan['jobs']==cards and set(logs)==set(cards),tag)
        bins=defaultdict(Counter)
        for key,j in cards.items():
            t=logs[key]
            require(t['phase']==('design'if j['inspection']else'validation'),key)
            n=Counter(t['groups'])
            require(n['documents']==1 and n['ready']==int(bool(t['output']))and n['written']==n['claims']*n['ready'],key)
            require(n['knownWritten']+n['unknown']==n['written']and n['knownWritten']<=n['known']and
                    n['known']==0 and n['aligned']==0,key)
            require(hex64(t['record'])and hex64(t['grade']),key)
            bins[t['phase']+'-'+j['mode']].update(n)
        summary[tag]=tidy(bins)
        require(summary[tag]==s['totals'],tag)
    if 'wrappers'in active:
        recheck=rd('wrappers')
        require(recheck['lock']==sha('canvas90')and rd('canvas90')['earlier']==sha('canvas')and
                set(recheck['items'])==set(cards),'wrapper seal')
        if 'pen96'in active:
            extra=rd('wrappers96')
            require(extra['lock']==sha('canvas96')and rd('canvas96')['earlier']==sha('canvas90')and
                    set(extra['items'])==set(cards),'pen recheck seal')
        totals=defaultdict(lambda:defaultdict(Counter))
        for key,item in recheck['items'].items():
            j=cards[key]
            require(item['phase']==('design'if j['inspection']else'validation')and item['mode']==j['mode']and hex64(item['audit']),key)
            count=item['counts'];n=count['proxies'];bucket=totals[item['phase']+'-'+j['mode']]
            bucket['all'].update(count)
            require(set(item['labels'])=={'pf088','pf090','whole_vector','pixel_mask'},key)
            if 'pen96'in active:
                z=extra['items'][key]
                require(z['mode']==item['mode']and z['phase']==item['phase']and z['counts']==count and hex64(z['audit']),key)
                require(set(z['labels'])==set(z['reader'])=={'pf096'}and
                    [a['state']for a in z['labels']['pf096']['pages']]==[a['state']for a in item['labels']['pf090']['pages']],key)
                item=dict(item,reader={**item['reader'],**z['reader']},labels={**item['labels'],**z['labels']})
            require(all(item['reader'][t]==runs[t][key]['record']for t in runs),key)
            for tag,v in item['labels'].items():
                stats=Counter(v['summary']);pages=v['pages']
                field=lambda k:stats.get(k,0)
                require(len(pages)==n and sum(r['state']=='confirmed'for r in pages)==count.get('confirmed',0),key)
                for m in ['empty','changed','confirmed']:
                    require(sum(r['state']==m for r in pages)==count.get(m,0),key)
                if tag in runs:
                    r=Counter(runs[tag][key]['groups'])
                    require(stats['offered']==r['claims']and stats['returned']==r['written']and stats['files']==r['ready'],tag)
                    require(field('written')+field('other')==stats['returned']and field('nominated')+field('outside')==stats['offered'],tag)
                measures=Counter()
                for t in pages:
                    require(not t['placed']or t['printed']and t['state']=='confirmed',tag)
                    require(not t['printed']or t['offered'],tag)
                    measures.update(written=int(t['printed']),nominated=int(t['offered']),located=int(t['placed']),pair=int(t['audit']),
                        unverified=int(t['state']!='confirmed'and t['printed']),
                        misplaced=int(t['state']=='confirmed'and t['printed']and not t['placed']))
                    if t['audit']:
                        require(t['placed']and set(t['visual'])=={'2','3'},tag)
                        for a,b in t['visual'].items():
                            require(all(0<=b[m]<=1 for m in ['iou','precision','recall'])and b['colour']>=0,key)
                            require(not b['strict']or b['shape']and b['colour']<=.140001 and min(b['precision'],b['recall'])>=.939999,key)
                            measures['precise'+a]+=int(b['strict']);measures['shape'+a]+=int(b['shape'])
                        measures['both']+=int(all(m['strict']for m in t['visual'].values()))
                require(all(field(k)==v for k,v in measures.items()),(tag,key,'two resolutions'))
                bucket[tag].update(stats)
        compare={k:tidy(x)for k,x in totals.items()}
    return dict(primary=summary,forms=compare)


def engineering(raw,hashes,active):
    path='draught/distinct/'
    sha=lambda n:digest(raw(path+n+'.json'))
    rd=lambda n:json.loads(raw(path+n+'.json'))
    first=json.loads(raw('draught/selection.json'))
    require(first['control']==hashes['pf091']and first['origin']==digest(raw('draught/website.json')),'source sheets')
    require(digest(raw('draught/selection.json'))=='cf50f55bf11de004758c3af28c46d6dc9713832d053cc927792d64e764aa750a','sheet selection')
    require([p for n,g in sorted(first['page_lists'].items())for p in g]==list(range(1,54)),'sheet order')
    program=rd('manifest')
    require(sha('manifest')=='d8450653655d1eaed41decedc8ae76e63c8f84e3e838a78a295d911588d9a3ff'and
       program['baseline']==hashes['pf091']and program['parent']==sha('prepared')and len(program['jobs'])==60,'sheet protocol')
    require(rd('prepared')['first']==digest(raw('draught/selection.json')),'positions')
    require(rd('pf092')==dict(version='pf092',base=sha('manifest'),method=hashes['pf092']),'drawing release')
    comp=rd('equivalent/plan');pin=rd('equivalent/pinned')
    require(set(comp['modes'])==set(REPAIRED)and comp['plan']==sha('manifest')and
            pin['script']==hashes['pf092']and pin['plan']==sha('equivalent/plan'),'empty key control')
    definition=rd('scores/definition')
    require(definition['plan']==sha('manifest'),'drawing metric')
    out={}
    for kind,tags in [('figure-',COMPARE),('compat-',REPAIRED)]:
        clean=kind=='compat-'
        metrics={}
        applicable={k:v for k,v in program['jobs'].items()if not clean or v['editor']=='conventional'}
        for tag in tags:
            if kind+tag not in active:continue
            group=rd('equivalent/scores/'+tag if clean else'scores/'+tag+'-all')
            require(group['method']==tag and group['plan']==sha('equivalent/plan'if clean else'scores/definition'),tag)
            require(set(group['cases'])==set(applicable),tag)
            columns=defaultdict(Counter)
            for k,x in group['cases'].items():
                j=applicable[k]
                require(x['tool']==tag and hex64(x['run'])and x['calculator']==definition['calculator'],k)
                require(x['elapsed']>=0 and (x['output']==None or hex64(x['output'])),k)
                item=x['summary'];c=Counter(item)
                unit=12 if j['editor']=='conventional'else 4
                require(c['books']==1 and c['file']==int(bool(x['output']))and c['marks']==j['n']==unit*j['pages'],k)
                require(all(type(v)==int and v>=0 for v in c.values()),k)
                require(c['marks']==c['positive']+c['drop']+c['changed']+c['double'],k)
                require(c['written']==c['geometry']+c['otherPage']+c['unpaired']and c['otherPage']==total(x['rejected']),k)
                require(c['pixels']<=c['geometry']<=c['positive']and c['body']<=c['reopened']<=c['file'],k)
                require(c['complete']<=min(c['paint'],c['style'],c['metadata'])<=c['geometry'],k)
                require(all(c[f]==j['roles'].count(f)*unit for f in ['changed','drop','double']),k)
                classes=counters(x['classes'].values())
                for field in ('positive','comment','sourceImage','geometry','complete','metadata','style','paint','pixels','author','width','rect'):
                    require(c[field]==classes.get(field,0),(k,field))
                batch=('inspection'if j['inspection']else'validation')+'-'+j['editor']+'-'+j['revision']
                columns[batch].update(item)
                if x['pairs']and x['pairs'].get('counters'):
                    columns[batch].update({'suni_'+k:v for k,v in x['pairs']['counters'].items()})
            metrics[tag]=tidy(columns)
        out['compat'if clean else'baseline']=metrics
    return out


def retry_report(raw,files,preview):
    # Preserve all failed invocations in every primary table. Check that
    # the numerical supplement corresponds to exactly those method/mark IDs.
    def book(name,receipt,stamp):
        loc=name+'/ledger/'
        require(digest(raw(receipt))==stamp,receipt)
        body=json.loads(raw(receipt))
        require(hex64(body['grade'])and body['schema']==1,receipt)
        if loc+'verified.json' not in files:
            require(preview,'unverified trial '+name)
            return body,None,{}
        proof=json.loads(raw(loc+'verified.json'))
        require(proof['complete']and proof['rows']==digest(raw(loc+'results.csv')),name)
        rows=defaultdict(dict)
        for x in csv.DictReader(io.StringIO(raw(loc+'results.csv').decode('utf8'))):
            if name=='field48'and not x['method'].startswith('gamma'):continue
            require(x['id']not in rows[x['method']],name)
            rows[x['method']][x['id']]=x['outcome']
        return body,proof['scores'],rows
    cloner,gamma='supplement/cloner.json','supplement/gamma.json'
    old={d:book(d,cloner,'348f105e15abb0e9813397d29f74895a935809843ce1e1842fd9498a96bc8b3d')for d in ['references','shelf']}
    receipt=old['shelf'][0];obs=receipt['comparisons']
    require(receipt['versions']==['1.26.5','1.26.7','1.26.7'] and len(obs)==7,'replay modes')
    items=set();pairs=set();groups=defaultdict(Counter);buckets=defaultdict(Counter)
    for trial in obs:
        d,k,m=trial['dataset'],trial['key'],trial['tool']
        body,proof,rows=old[d]
        require(trial['code']=='TimeoutExpired'and 360<=trial['elapsed']<370 and 3<=trial['delay']<8,k)
        require(len(trial['pdf'])==3 and all(hex64(s)for s in trial['pdf']),m)
        if proof is not None:
            require(proof[m+'/'+k]==trial['original'],m)
            failed={i for i,y in rows[m].items()if i.startswith(k+'/')and y=='failed'}
            require(failed=={r[0]for r in trial['rows']},k)
        for mark,kind,label in trial['rows']:
            require(kind in ['unknown','retained']and mark.startswith(k+'/')and (m,mark)not in items,mark)
            require((kind=='unknown'and label in ['placed_unknown','defer'])or
                    (kind=='retained'and label in ['blank','page','disjoint','defer']),mark)
            items.add((m,mark));pairs.add(mark);groups[kind][label]+=1;buckets[d+'/'+m][kind]+=1
    require(len(pairs)==101 and len(items)==110,'cloner supplementary rows')
    c=dict(cases=len(obs),observations=len(items),ids=len(pairs),bucket=tidy(buckets),categories=tidy(groups))
    follow,proof,rows=book('field48',gamma,'52ff23f5755523f10725e2e65f9dadaefe87318b8bc630e0bfcb1661a2bf2fd9')
    require(follow['grade']==receipt['grade']and follow['key']=='ar268'and follow['origin']=='URLError10060','loopback')
    repeats=follow['replays']
    require(len(repeats)==2 and all(all(hex64(x)for x in row.values())for row in repeats),'replay runs')
    result={}
    for m in ['gamma','gamma_plain','gamma_all']:
        replacement={k:y for k,tag,y,_ in follow['rows']if m==tag}
        require(len(replacement)==25 and all(k.startswith('ar268/')for k in replacement),'replacement identities')
        summary={'recovered':dict(Counter(replacement.values()))}
        if proof is not None:
            require(proof['ar268/gamma']==follow['original'],'timeout record')
            base=rows[m]
            require(len(base)==872 and set(replacement)=={k for k,t in base.items()if t=='failed'},m)
            counts=dict(Counter(base.values()))
            summary['registered']=counts
            updated={**base,**replacement}
            summary['sensitivity']=dict(Counter(updated.values()))
            require(total(summary['sensitivity'])==872,m)
        result[m]=summary
    return dict(cloner=c,gamma=result)

def field_report(raw,hashes,filenames,preview):
    allsets=bundles()
    active={key for key,group in allsets.items()if set(group)<=set(filenames)}
    for tag,group in allsets.items():
        require(tag in active or preview and not set(group)&set(filenames),'incomplete named set '+tag)
    if 'collections'not in active:
        require(preview and not active,'index')
        return {}
    out={'reading':collection(raw,hashes,active),'stages':sorted(active)}
    if 'drawings'in active:out['drawing']=engineering(raw,hashes,active)
    if 'wide'in active:out['printing']=handout(raw,hashes)
    for label in ['manuals','chapters']:
        if label not in active:continue
        out[label]=manual_report(raw,hashes,label,False)
        if label=='manuals'and 'manuals-long'in active:out[label]['longWait']=manual_report(raw,hashes,label,False,False,True)
        if label+'-supplement'in active:out[label]['sensitivity']=manual_report(raw,hashes,label,True,label+'-width'in active)
    if 'companion'in active:out['cohorts']=paper_breakdown(raw,filenames,preview)
    for part in ['bind40','remit']:
        if part in active:
            require('passage-version'in active,'trial version')
            out[part]=independent_series(raw,hashes,part)
    if 'locator-page'in active:
        require('bind40'in active,'locator series')
        out['pageStudy']=page_study(raw)
    if 'review-both'in active:
        require('bind40'in active,'joint decisions')
        out['equalReview']=equal_review(raw,hashes)
    if 'library'in active:out['library']=second_library(raw,hashes)
    if 'review-replay'in active:out['reviewReplay']=review_again(raw,hashes)
    if 'drawing-render'in active:out['renderControls']=render_controls(raw)
    if 'paper-collection'in active:
        out['morePaper']=more_paper(raw,hashes)
        if 'shape-retry'in active:out['morePaper']['retry']=reader_repeats(raw,'supplement-sheets')
    if 'library-retry'in active:
        if 'library'in active:out['library']['retry']=reader_repeats(raw)
        else:require(preview,'missing library')
    for name,flag,key in [('library','library','library'),('supplement-sheets','paper-collection','morePaper')]:
        if flag in active and 'guard-'+name in active:
            require('guard-plan'in active and 'guard-cues'in active,'guard plan')
            out[key]['guard']=mounted_followup(raw,name,guard=True)
            if 'plate-'+name in active:out[key]['guardVsPlate']=reprint_pairs(raw,name,True)
        if flag in active and 'plate-'+name in active:
            require('plate-plan'in active and 'plate-cues'in active,'reprint plan')
            out[key]['plate']=mounted_followup(raw,name,plate=True)
            if 'print-'+name in active:out[key]['newVsPrint']=reprint_pairs(raw,name)
        if flag in active and 'print-'+name in active:
            require('print-plan'in active and 'print-cues'in active,'print plan')
            out[key]['printed']=mounted_followup(raw,name,printed=True)
        if flag in active and 'policy-'+name in active:
            require('policy-plan'in active and 'reader-policy'in active,'reader plan')
            out[key]['policy']=mounted_followup(raw,name,True)
        if flag in active and 'form-'+name in active:
            require('form-plan'in active,'later comparison plan')
            out[key]['form']=mounted_followup(raw,name)
        if flag in active and name+'-recovery'in active:out[key]['recovery']=reader_recovery(raw,name)
        if flag in active and name+'-null'in active and (('shape-retry'if name!='library'else'library-retry')in active):out[key]['sensitivity']=null_sensitivity(raw,name)
    if 'spelling'in active:out['spelling']=word_development(raw,hashes)
    if 'proceedings'in active:
        require('spelling'in active,'development gate')
        out['proceedings']=conference_record(raw,hashes,out['spelling']['eligible'],'proceedings-width'in active)
    if 'physical-pages'in active:out['physical']=physical_tests(raw)
    if 'reader-policy'in active:out['policy']=reader_build_checks(raw)
    if 'guides'in active:out['guides']=guide_report(raw)
    if 'guard-text'in active:out['guardText']=guard_text_check(raw)
    if 'new-workspace'in active:
        require('doc-worker'in active,'workspace initial')
        out['freshGamma']=document_worker(raw,isolated=True)
    for name,sub in [('world-reprints','publicLabels'),('world-supplement','publicExtra'),('world-follow','publicMore')]:
        later=name=='world-supplement';future=name=='world-follow'
        if name in active:
            if later and 'world-reprints'not in active and preview:continue
            out[sub]=world_public(raw,later,future)
            if name+'-check'in active:out[sub]['sight']=world_sight(raw,later,out[sub],future)
    if 'proof-external'in active and 'publicMore'in out:
        out['proofRepeat']=proof_repeat(raw,out['publicMore'])
    if 'letters-text'in active:out['lettersText']=guard_text_check(raw,'letters')
    if 'proof-text'in active:out['proofText']=guard_text_check(raw,'proof')
    if 'type-grid'in active:out['typeGrid']=type_controls(raw,'proof-text'in active)
    if all(s in active for s in ('letters-text','guard-text','world-supplement','world-reprints','type-grid')):
        out['printCompare']=compare_printing(raw,'proof-text'in active)
    if 'doc-worker'in active:out['docWorker']=document_worker(raw)
    if 'guard-cues'in active:out['guardQA']=reader_build_checks(raw,guard=True)
    if 'desk-fixtures'in active and 'doc-worker'in active:out['deskOriginals']=desk_originals(raw)
    if 'desk-renewed'in active and 'print-fresh'in active:out['deskRenewed']=desk_originals(raw,True)
    if 'desk-packets'in active:out['deskNotes']=desk_notes(raw)
    if 'plates-grid'in active:
        out['packets']=chart_packets(raw,'chart-post'in active,'chart-repeat'in active)
    if 'plate-cues'in active:out['plateGuard']=reader_build_checks(raw,plate=True)
    if 'print-cues'in active:out['printGuard']=reader_build_checks(raw,True)
    if 'print-view'in active and 'doc-worker'in active:out['printView']=document_worker(raw,'print-paired')
    if 'print-fresh'in active:out['printFresh']=document_worker(raw,'print-holdout')
    if 'guide-sight'in active:out['guideSight']=guide_sight_check(raw)
    for tag,key in [('supplement-sheets','morePaper'),('library','library')]:
        for series in ('first','later'):
            if 'fields-'+tag+'-'+series in active:
                require('retention'in active and key in out and (series=='first'or'policy'in out[key]and'form'in out[key]),'name checks complete')
                out[key]['fields'+series.title()]=authorship(raw,tag,series)
            if 'clean-'+tag+'-'+series in active:
                require('clean-plan'in active and key in out and (series=='first'or'form'in out[key]),'clean checks complete')
                out[key]['clean'+series.title()]=clean_surface(raw,tag,series)
            if 'surfaces-'+tag+'-'+series in active:
                require('surfaces'in active and 'form-plan'in active and key in out and (series=='first'or'form'in out[key]),'source checks complete')
                out[key]['glyphs'+series.title()]=glyph_checks(raw,tag,series)
    if 'annual'in active:out['annual']=volume_report(raw)
    if 'editions'in active:out['editions']=volume_report(raw,True)
    if 'follow'in active:out['follow']=volume_report(raw,True,True)
    if 'pages-sample'in active:out['pagesSample']=pages_sample(raw)
    if 'span-control'in active:out['spanControls']=span_controls(raw)
    if 'span-replay'in active:out['spanReplay']=span_replay(raw)
    if 'issued'in active and 'editions'in active:out['datedControls']=annual_controls(raw)
    if {'editions','annual','rerun-annual'}<=active:out['annualReplay']=edition_replay(raw)
    if {'label-audit','annual','editions','follow'}<=active:out['referencesByBody']=paragraph_keys(raw,out)
    if {'follow','span-control'}<=active:out['upgrade']=newest_contrast(out)
    if {'delayed','annual','editions'}<=active:out['waitingCheck']=wait_replay(raw)
    budgets={'bind40','guides','proceedings','world-reprints','world-supplement','world-follow','proof-text','proof-external'}
    if budgets<=active:out['workload']=budget_records(raw,{'annual','editions','follow'}<=active)
    if not preview:require('workload'in out and len(out['workload'])==9,'all workload groups')
    if 'numbered-footers'in active:out['numbered']=counter_follow(raw)
    if 'retries'in active:out['retries']=retry_report(raw,set(filenames),preview)
    return out

def width_rows(raw,prefix,rec,parent,chapter):
    """Reconcile this diagnostic to each initial and repeated score hash."""
    fn=lambda k:raw(prefix+'width/'+k)
    info=json.loads(fn('plan.json'));verified=json.loads(fn('proof.json'))
    require(verified['plan']==digest(fn('plan.json'))and info['registration']==parent,'width provenance')
    require(rec['evaluator']==info['grader']and all(hex64(info[k])for k in ('code','note','judge')),'width observer')
    files={};source={}
    for stage in (['first','guarded']if chapter else['first','guarded','activation']):
        matches=rec if stage=='first'else json.loads(raw(prefix+stage+'/book.json'))
        for tool,volumes in matches['scores'].items():
            for name,stamp in volumes.items():
                files[stage+'/'+tool+'/'+name]=stamp['score']
                source[name,tool]=stage
    require(files==verified['tested'],'width replay coverage')
    body=fn('observed.csv')
    require(digest(body)==verified['rows'],'width evidence')
    rows={};tools={k:t for t,l in rec['modes'].items()for k in l}
    for item in csv.DictReader(io.StringIO(body.decode())):
        name=item['pair'];m=item['method'];code=name,int(item['number']),m
        stage=item['stage']
        require(source[name,tools[m]]==stage and code not in rows,'width group')
        a,b,i,j,q=[int(item[k])for k in ('missing','extra','zero_missing','zero_extra','positive_overlap')]
        require(0<=i<=a and 0<=j<=b and a+b>0 and q>=0,'width counts')
        z=item['result']
        require(z in ('blank','disjoint','extra','partial','shift'),'width type')
        rows[code]=(z,int(q>0 and i==a and j==b))
    require(len(rows)==verified['n'],'width index')
    return rows

def repair_cells(raw,prefix,docs,rec,parent,activate,patient=False):
    # Reconstruct a separate sensitivity panel. The registering run,
    # including any interrupted process, stays in the original matrix.
    meta=rec['scores']
    fixes={}
    for subset in (['long-wait']if patient else ['activation','guarded']if activate else['guarded']):
        layer=prefix+subset+'/'
        read=lambda k:raw(layer+k)
        plan=json.loads(read('plan.json'))
        done=json.loads(read('book.json'))
        body=read('results.csv')
        require(done['plan']==digest(read('plan.json'))and digest(body)==done['matrix'],subset)
        require(plan['parent']==parent and rec['evaluator']==plan['grader']and hex64(plan['adapter']),subset)
        typed=subset=='activation'
        if typed:
            expected={('hypothesis','m0%dletter'%i)for i in range(1,6)}
            require(plan['option']=='--experimental-strip-types'and plan['application']=='hypothesis',subset)
        elif patient:
            require(plan['method']=='TimeoutError' and (plan['original'],plan['extended'],plan['sampling'])==(180,1500,2)and hex64(plan['base']),subset)
            expected={('gamma',k)for k,q in meta['gamma'].items()if q['error']=='TimeoutError'}
        else:
            require(plan['method']=='LabMemory',subset)
            expected={(t,k)for t,v in meta.items()for k,q in v.items()if q['error']=='LabMemory'}
        require(set(plan['initial'])=={k if typed else t+'/'+k for t,k in expected},subset)
        require({(t,k)for t,d in done['scores'].items()for k in d}==expected,subset)
        for t,k in expected:
            current=meta[t][k];next_=done['scores'][t][k]
            first=plan['initial'][k if typed else t+'/'+k]
            require(not current['ok']and first['receipt']==current['run'],subset+' source')
            if typed:require(current['error']=='RuntimeError'and hex64(first['log']),subset)
            else:require(first['group']==docs[k]['series'],subset)
            require(hex64(next_['run'])and hex64(next_['score'])and next_['run']!=current['run'],subset)
            meta[t][k]=next_
        numbers=0
        for line in csv.DictReader(io.StringIO(body.decode('utf8'))):
            k=line['pair'];j=int(line['number'])
            require(1<=j<=docs[k]['n'],k)
            for m in (rec['modes']['hypothesis']if typed else[line['method']]):
                code=k,j,m
                require(code not in fixes,subset)
                fixes[code]=[line[m+s]for s in ('','_near','_same_letters','_same_contents')]if typed else [
                    line[c]for c in ('status','near','same_letters','same_contents')]
            numbers+=1
        require(numbers==done['n'],subset+' count')
        require(all((k,j,m)in fixes for t,k in expected for j in range(1,docs[k]['n']+1)for m in rec['modes'][t]),subset)
    return fixes

def manual_report(raw,hashes,source='manuals',adjust=False,audit=False,patient=False):
    """Check all 9,117 annotated cases, including failed books. No dependencies."""
    chapter=source=='chapters'
    prefix='python-'+source+'/'
    load=lambda f:json.loads(raw(prefix+f+'.json'))
    sha=lambda f:digest(raw(prefix+f+'.json'))
    chosen=load('criteria');vols=load('inputs');proof=load('registration')
    rec=load('public/book');docs=vols['titles'];txt=raw(prefix+'public/results.csv')
    require(sha('criteria')==vols['plan']==rec['criteria']and proof['inputs']==sha('inputs'),'PSF locks')
    expected=2913 if chapter else 9117
    pages_tested=0
    if chapter:
        read_previous=lambda k:raw('python-manuals/'+k+'.json')
        previous=json.loads(read_previous('registration'))
        originals=json.loads(read_previous('inputs'))['titles']
        require(chosen['parent']==digest(read_previous('registration'))==proof['parent'],'original PSF tests')
        require(proof['apps']==previous['apps']and proof['code']==previous['code']and proof['timeouts']==previous['timeouts'],'fixed adapters')
        require(set(docs)==set(chosen['volumes'])=={k for k,v in originals.items()if v['series']=='sections'},'controls')
        for k,v in chosen['volumes'].items():
            require(docs[k]=={**originals[k],'lock':v['after']}and v['registry']==previous['books'][k],k)
            require(v['dpi']==48 and v['pixels']==v['words']==v['distinct']==docs[k]['end'],k)
            require(all(hex64(v[x])for x in ['truth','source','after_pdf','before_pdf'])and v['after_pdf']!=v['before_pdf'],k)
            pages_tested+=v['pixels']
        require(sum(q['repeated']for q in chosen['volumes'].values())==144,'reused references')
        chosen=json.loads(read_previous('criteria'))
    else:require(sha('page_separator')==proof['separator']and load('page_separator')['initial']==sha('criteria'),'separator')
    require(sha('registration')==rec['proof']and proof['apps']['test96.html']==hashes['pf096'],'PSF build')
    require(len(chosen['titles'])==28 and len(docs)==(18 if chapter else 74)and rec['complete']and digest(txt)==rec['matrix'],'PSF inputs')
    require(all(len(q['manuals'])==29 and hex64(q['archive'])for q in chosen['batches'].values()),'archive checks')
    require(set(chosen['titles'].values())==set.intersection(*(set(t['manuals'])for t in chosen['batches'].values())),'common titles')
    modes={'pf096':['pf096','pf096_all'],'gamma':['gamma','gamma_plain','gamma_all'],
           'zotero':['zotero','zotero_top'],'margin11':['margin11','margin11_top'],'margin':['margin','margin_top'],
           'hypothesis':['hypothesis','quote'],'cloner':['cloner']}
    require(modes==rec['modes']and set(modes)==set(rec['scores'])==set(proof['order']),'manual systems')
    methods=rec['systems']
    tag={a:m for m,labels in modes.items()for a in labels}
    require(len(methods)==len(tag)and set(methods)==set(tag),'manual methods')
    require(proof['books']=={name:z['lock']for name,z in docs.items()},'manual answers')
    sizes=width_rows(raw,prefix,rec,sha('registration'),chapter)if audit else {}
    fixes=repair_cells(raw,prefix,docs,rec,sha('registration'),not chapter,patient)if adjust or patient else {}
    changed=len(fixes)
    counts=defaultdict(Counter);per=defaultdict(lambda:defaultdict(Counter))
    by=defaultdict(lambda:defaultdict(Counter))
    checked={};errors=Counter();warnings=defaultdict(Counter)
    releases={'sections':'base'}if chapter else{'letter':'letter','revised':'revised','sections':'base'}
    problems={}
    for k,d in docs.items():
        c=d['code'];g=d['series']
        require(k==c+g and c in chosen['titles']and g in releases,k)
        pages=chosen['pages'][chosen['titles'][c]]
        require(pages['base']==d['start']and d['longest']==(chosen['titles'][c]=='library.pdf'),k)
        if g=='sections':
            u=chosen['controls'][c];a,b=u['remove'];x,y=u['twice']
            require(d['end']==d['start']-b+a+y-x and (b<=x or y<=a),k)
        else:require(pages[g]==d['end'],k)
        require(3*min(100,d['start'])==d['n']+total(d['rejected'])and total(d['classes'])==d['n'],k)
        for t in modes:
            info=rec['scores'][t][k]
            require(hex64(info['run'])and hex64(info['score'])and info['ok']==(not info['error']),k)
            require(all(hex64(b)for b in info['outputs'].values())and info['seconds']>=0,k)
            if not info['ok']:
                errors[t+'/'+info['error']]+=1
                problems[t+'/'+k]=info['error']
            elif t=='cloner':require(info['child']=='1.26.7','isolated child')
            warnings[t].update(info['extra'])
    for t in modes:require(set(rec['scores'][t])==set(docs),t)
    labels={'retained','unknown','removed','double'}
    fail={'defer','failed','no_geometry'}
    bad={'extra','partial','shift','blank','disjoint','invalid','duplicate','page'}
    both={'first','second','first_off','second_off','elsewhere'}
    used=set()
    for item in csv.DictReader(io.StringIO(txt.decode('utf8'))):
        k=item['pair'];g=item['task'];j=int(item['number']);cat=item['kind'];s=item['stratum'];d=docs[k]
        require((k,j)not in used and 1<=j<=d['n']and g==d['series'],k)
        used.add((k,j))
        require(s in ['short','phrase','line']and 1<=int(item['size'])<=110,k)
        require(cat in labels and (g=='sections'and cat!='unknown'or g!='sections'and cat in ('retained','unknown')),k)
        keep=cat=='retained';moving=item['moved']
        require(moving in (('0','1')if keep else ('',)),k)
        known=d['longest']
        counts[k].update([cat])
        if keep:counts[k].update(['moved'if moving=='1'else'fixed'])
        buckets=[g,g+'-long'if known else g+'-others',g+'-'+s]
        if keep:buckets.append(g+('-moved'if moving=='1'else'-fixed'))
        for m in methods:
            if (k,j,m)in fixes:
                require(item[m]=='failed','replace only failed calls')
                replacement=fixes.pop((k,j,m))
                for a,b in zip(('','_near','_same_letters','_same_contents'),replacement):item[m+a]=b
            z=item[m];near=int(item[m+'_near']);same=int(item[m+'_same_letters']);content=int(item[m+'_same_contents'])
            ok=rec['scores'][tag[m]][k]['ok']
            require(ok or z=='failed',k+m)
            place=z not in fail
            require(near in (0,1)and same in (0,1)and content in (0,1)and
                    (not near or keep and place)and (z!='exact'or near)and
                    (place or not same and not content),k+m)
            if place:
                require((z=='exact'or z in bad)if keep else
                    z in both if cat=='double'else z==('written'if cat=='removed'else'unknown'),k+m)
            nums=Counter(total=1)
            if keep:
                nums['n']=1
                if place:
                    nums['exact'if z=='exact'else'miss']=1
                    nums['near']=near;nums['same']=same;nums['content']=content
                    if z=='exact'and content:nums['withNote']=1
                    if z=='page':nums['pageError']=1
                    if audit and z in ('blank','disjoint','extra','partial','shift'):
                        label,alpha=sizes.pop((k,j,m))
                        require(label==z,'width mismatch')
                        nums['samePageMismatch']=1
                        nums['zeroOnly']=alpha
                else:nums[z]=1
            else:
                nums[cat]=1
                if z=='failed':nums[cat+'Fail']=1
                elif z=='no_geometry':nums[cat+'NoGeometry']=1
                elif place:
                    nums[cat+'Placed']=1
                    if cat=='double':nums[z]=1
            for b in buckets:by[b][m].update(nums)
            per[k][m].update(nums)
    require(not sizes and not fixes and len(used)==expected==rec['n']==sum(d['n']for d in docs.values()),'manual rows')
    for k,d in docs.items():
        ct=counts[k]
        require(ct['retained']==d['classes'].get('confirmed',0)and ct['moved']==d['where'].get('moved',0)
           and ct['fixed']==d['where'].get('fixed',0)and ct['removed']==d['classes'].get('removed',0)
           and ct['double']==d['classes'].get('double',0),k)
    for row in by.values():
        for n in row.values():
            require(n['n']==sum(n[k]for k in ['exact','miss','defer','failed','no_geometry']),'manual sums')
            require(n['total']==sum(n[k]for k in ['n','unknown','double','removed']),'manual strata')
            require(n['doublePlaced']==sum(n[k]for k in both),'double results')
    # Numbers by book remain available, including the volumes without
    # reference positions. No vote based on the number of highlights.
    score={}
    for g in releases:
        ids=[k for k,z in docs.items()if z['series']==g]
        votes={}
        for m in methods:
            v=Counter()
            for k in ids:
                ref=per[k]['pf096'];other=per[k][m]
                if not ref['n']:v['noLabel']+=1;continue
                delta=ref['exact']-other['exact']
                v['more'if delta>0 else'less'if delta<0 else'equal']+=1
            votes[m]=dict(v)
        score[g]=dict(titles=len(ids),rejected=sum(total(docs[k]['rejected'])for k in ids),
            empty=sum(counts[k]['retained']==0 for k in ids),votes=votes)
    return dict(books=score,groups={k:tidy(v)for k,v in by.items()},runs=dict(errors),notes=tidy(warnings),
           problems=problems,audit=audit,updated=changed,checkedPages=pages_tested,byBook={k:tidy(v)for k,v in per.items()},
           systems=methods,longest={z['series']:[z['start'],z['end']]for z in docs.values()if z['longest']})

def second_library(raw,hashes):
    # Additional public reader experiment. Retain both initial generation
    # failures and catalog-preserving replacements. No personal fields.
    rd=lambda k:json.loads(raw('library/'+k+'.json'))
    fp=lambda k:digest(raw('library/'+k+'.json'))
    sel=rd('selected');received=rd('received');seen=rd('inspect')
    first=rd('targets');fix=rd('catalog-copy');reg=rd('register')
    book=rd('public')
    require(fp('register')==book['reg']=='401c9474a150834eccd3bf52a25220223cb18524798e4869f95b261353c436d9','second register')
    require(fp('selected')==reg['order']==received['sample']and fp('received')==first['parent']==seen['parent'],'second input')
    require(fp('targets')==fix['parent']==reg['targets']and fp('catalog-copy')==reg['rebuilt']and fp('inspect')==reg['cohort'],'second set')
    require(first['code']==seen['code']==reg['source']['second_stage.py']and fix['code']==reg['source']['second_catalog.py'],'second producer')
    require(reg['cloner']=='1.26.7'and all(hashes[t]==reg['apps'][t]['qa']for t in ('pf098','pf099')),'second implementations')
    require(set(reg['methods'])=={'gamma','cloner','align','maforn','unique','pf098','pf099'},'systems')
    allsystems=set(reg['methods'])|{s+'_all'for s in ('pf098','pf099','gamma')}
    require(set(sel['files'])==set(received['entries'])==set(seen['rows'])and len(sel['files'])==62,'reader index')
    repo={};counts=Counter();marks=Counter();books={}
    for h,v in sel['catalogs'].items():
        n=v['n'];pick=list(range(n))if n<=8 else [(2*j+1)*n//16 for j in range(8)]
        require(v['pick']==pick and re.fullmatch('[0-9a-f]{40}',v['commit'])and re.fullmatch('[A-Za-z0-9._-]+/[A-Za-z0-9._-]+',v['repo']),'reader catalog')
        stats=Counter(n=n,picked=len(pick))
        for j,q in enumerate(pick):
            k='e%s%02d'%(h,j);item=sel['files'][k];entry=received['entries'][k];obs=seen['rows'][k]
            require(item['index']==q and re.fullmatch('[0-9a-f]{40}',item['git']),'reader sample')
            counts[obs['status']]+=1
            if 'sha256'in entry:
                require(hex64(entry['sha256'])and item['url'].startswith('https://raw.githubusercontent.com/'+v['repo']+'/'+v['commit']+'/'),'reader origin')
                stats.update(download=1,pages=obs['pages'])
            elif 'reason'in item:require(obs['status']==item['reason'],'not available')
            if obs['status']!='ok':continue
            require(obs['n']==total(obs['types'])>0 and obs['marked']<=obs['pages'],'reader notes')
            stats.update(books=1,notes=obs['n']);marks.update(obs['types'])
            books[k]=obs
        repo[h]=dict(source=v['repo'],commit=v['commit'],**stats)
    require(len(books)==25 and total(marks)==2393 and len(repo)==10 and set(books)==set(first['rows']),'reader pool')
    require(set(book['rows'])==set(reg['tasks'])and len(book['rows'])==75,'reader batch')
    report=_library_views(reg,first,book,fix,books,marks,received,allsystems,lambda k:k[1])
    return dict(archives=repo,selection=dict(counts),types=dict(marks),variants=report)

def _library_views(reg,first,book,fix,books,marks,received,allsystems,owner):
    phases=reg['stages'];require(phases==['cover','mixed','inset'],'phases')
    report={}
    for stage in phases:
        totalcounts=Counter()
        methods=defaultdict(Counter)
        types=defaultdict(Counter)
        byOwner=defaultdict(Counter)
        byDoc={}
        for k,origin in sorted(books.items()):
            key=k+'-'+stage
            if key in fix.get('rejections',{}):
                totalcounts.update(notTested=1,notCounted=origin['n'])
                continue
            plan=first['rows'][k][stage];row=book['rows'][key]
            if plan['status']!='ok':
                require(plan==dict(status='AssertionError',at=121),'input check')
                plan=fix['entries'][key];totalcounts['rebuilt']+=1
            require(plan['status']=='ok'and row['inputs']==reg['tasks'][key]==plan['inputs']and
                row['inputs'][0]==received['entries'][k]['sha256']and hex64(row['inputs'][1]),'book pair')
            n=origin['pages'];seq=plan['seq']
            require(Counter(seq)[None]==(0 if stage=='inset'else 1)and all(p==None or int(p)==p and 0<=p<n for p in seq),'mapping')
            if stage=='inset':
                require(seq==list(range(n))and plan['verified']+len(plan['orderChanged'])==n,'inset')
                totalcounts.update(glyphs=plan['glyphs'],noQuote=len(plan['orderChanged']))
            if stage=='cover':require(seq==[None]+list(range(n)),'cover')
            require(row['n']==plan['n']==origin['n']and origin['types']==row['original']and row['id']==key,'book size')
            require(all(row[t]==plan[t]for t in ('keep','double','drop'))and counters([row['keep'],row['drop'],row['double']])==origin['types'],'fixture truth')
            require(set(row['results'])==allsystems and row['n']>0,'reader methods')
            K=total(row['keep']);D=total(row['drop']);R=total(row['double'])
            totalcounts.update(books=1,pages=n,keep=K,drop=D,double=R,n=row['n'],ap=total(row['visible']))
            byOwner[owner(k)].update(books=1,keep=K,drop=D,double=R,n=row['n'])
            for name,cnt in row['keep'].items():types[name].update(keep=cnt)
            for name,cnt in row['visible'].items():types[name].update(appearance=cnt)
            byDoc[k]=dict(keep=K)
            for m,res in row['results'].items():
                state=res['status'];stats=methods[m]
                require(state in ('ok','failed','empty')and hex64(res['run'])and res['seconds']>=0,'reader state')
                if m.endswith('_all'):require(res['run']==row['results'][m[:-4]]['run'],'same session')
                if m.startswith('pf')and state!='failed':
                    require(0<=res['selected']<=res['offered']and bool(res['selected'])==(state=='ok'),'reader decisions')
                keys=('full','text','place','read','drawn','double','insert')
                require(all((t in res)==(state=='ok')for t in keys),'reader output')
                if state=='ok':require(hex64(res['pdf']),'reader export')
                if state=='empty':require(res['pdf']is None,'no file')
                if state=='failed':stats.update(skipped=K)
                stats.update([state])
                stats.update(repaired=int(bool(res.get('readerRepair'))),background=int(bool(res.get('background'))))
                for name in set(origin['types']).union(*(set(res.get(t,{}))for t in keys)):
                    nums={v:res.get(v,{}).get(name,0)for v in keys}
                    require(all(type(val)==int and val>=0 for val in nums.values()),'reader metric')
                    require(nums['drawn']<=row['visible'].get(name,0)and nums['drawn']<=nums['full']<=nums['text']<=nums['place']<=row['keep'].get(name,0),'reader identity')
                    require(nums['place']+nums['insert']+nums['double']<=nums['read'],'reader counts')
                    if stage!='mixed':require(not nums['double'],'duplicated page')
                    stats.update(nums)
                    if state=='failed':types[name][m+'_skipped']+=row['keep'].get(name,0)
                    for t in ('full','place','read','text','drawn','double','insert'):
                        types[name][m+'_'+t]+=nums[t];byOwner[owner(k)][m+'_'+t]+=nums[t]
                byDoc[k][m]=[total(res.get('full',{})),total(res.get('place',{})),int(state=='failed')]
        require(totalcounts['n']+totalcounts.get('notCounted',0)==total(marks),'same notes')
        report[stage]=dict(truth=dict(totalcounts),methods=tidy(methods),types=tidy(types),owner=tidy(byOwner),documents=byDoc)
    return report

def paper_breakdown(raw,filenames,preview):
    # Retrospective split by source and target literal text. Never use
    # migration output to assign a stratum, including absent predictions.
    label='companion/types.json'
    require(digest(raw(label))=='0f04ca024dbfc88e1af4858c3d9b39e8fefdc4cf448eb108ee9eb68931ba6345','paper label digest')
    tables=json.loads(raw(label))['sets']
    sizes={'horizon':(917,58,273),'field48':(635,49,188),'extension':(1015,79,280)}
    order=('literal','hyphen','altered')
    require(set(tables)==set(sizes),'paper cohorts')
    out={}
    for suite,pairs in tables.items():
        base=suite+'/ledger/'
        if preview and base+'verified.json' not in filenames:continue
        locks=json.loads(raw(base+'public-inputs.json'))
        require(set(locks)==set(pairs),'paper keys')
        refs={};count=Counter()
        for pair,info in pairs.items():
            lock=locks[pair]
            require(info['receipt']==lock['lock'] and info['truth']==lock['truth'] and len(info['labels'])==lock['size'],'paper pairing')
            for i,(kind,stratum) in info['labels'].items():
                count[stratum]+=1
                require(stratum in order,'paper flag')
                refs[pair+'/'+i]=(kind,stratum)
        require(tuple(count[t]for t in order)==sizes[suite],'paper subgroups')
        cells={t:defaultdict(Counter)for t in order}
        seen=defaultdict(set);truth={}
        for name in [base+'results.csv',suite+'/selector/final/results.csv']:
            data=raw(name).decode('utf8')
            for row in csv.DictReader(io.StringIO(data)):
                method,key=row['method'],row['id']
                kind,which=refs[key]
                require(key not in seen[method] and row['kind']==kind and row['unique_page']=='1','unique paper row')
                seen[method].add(key)
                require(truth.setdefault(key,row['truth'])==row['truth'],'paper target')
                exact=int(row['exact']);placed=int(bool(row['prediction']))
                require(exact==int(row['truth']==row['prediction']) and bool(exact)==(row['outcome']=='exact'),'paper range')
                state='exact' if exact else 'miss' if placed else 'failed' if row['outcome']=='failed' else 'unplaced'
                dest=cells[which][method]
                dest[state]+=1;dest['n']+=1
                dest['near']+=int(row['overlap90'])
                if exact and row['body_ok']=='1' and '/selector/' not in name:
                    dest['withNote']+=1
                    dest['quoteRead']+=int(row['literal_copy'])
        keys=set(refs)
        require('gamma' in seen and 'hypothesis' in seen and all(v==keys for v in seen.values()),'paper denominators')
        out[suite]={t:tidy(cells[t])for t in order}
    return out

def reader_repeats(raw,source='library'):
    prefix=source+'/retry/'
    def file(key):return raw(prefix+key+'.json')
    def read(key):return json.loads(file(key))
    info=read('rules');plan=read('plan');audit=read('results')
    require(digest(file('rules'))==plan['rules']==('867c3cf07961a8db84a5dc69cec2ba0ba8edeae2081bc7c7ebfba6f44f727e7b'if source=='library'else'c17e14908f3dae912778ddc806aaa562218a5197c6cb1a02e7030f17df57cc40'),'new reader policy')
    require(info['registration']==digest(raw(source+'/register.json'))and info['outcomes']==['failed','partial'],'new reader batch')
    require(audit['plan']==digest(file('plan')) and set(plan['items'])==set(audit['trials']),'recheck coverage')
    first=json.loads(raw(source+'/public.json'))['rows']
    events={key+'/'+m.removesuffix('_all') for key,x in first.items() for m,y in x['results'].items() if y['status']=='failed'}
    require(set(plan['items'])==events,'fixed reader reruns')
    modes=defaultdict(Counter);details=defaultdict(Counter);reasons=Counter();later=Counter()
    for tag,trial in audit['trials'].items():
        key,who=tag.split('/');_,kind=key.split('-')
        paper=first[key];entry=plan['items'][tag]
        require(trial['inputs']==entry['inputs']==paper['inputs'],'identical reader documents')
        require(trial['first']==entry['first']==paper['results'][who]['run']and hex64(trial['second']),'recheck signature')
        require(set(trial['results'])=={m for m in paper['results']if m.removesuffix('_all')==who},'recheck outputs')
        reasons[entry['condition']]+=1
        if trial['error']:later[trial['error']]+=1
        for method,new in trial['results'].items():
            prior=paper['results'][method]
            require(new['run']==trial['second'] and prior['run']==trial['first']and new['status']in ['ok','empty','failed'],'recheck status')
            if prior['status']!='failed':continue
            N=total(paper['keep'])
            nums={k:total(new.get(k,{}))for k in ('full','place','text','read','insert','double')}
            require(0<=nums['full']<=nums['text']<=nums['place']<=N and nums['read']>=nums['place']+nums['insert']+nums['double'],'retry correspondence')
            require(new['status']=='ok'and hex64(new['pdf'])or new['status']!='ok'and not sum(nums.values()),'recheck result')
            for dst in (modes[method],details[kind+'/'+method]):
                dst.update(**nums,attempts=1,keep=N)
                dst.update([new['status']])
    return dict(attempts=len(events),modes=tidy(modes),cases=tidy(details),errors=dict(reasons),second=dict(later))

def independent_series(raw,hashes,name):
    """Verify every file, method and annotated position in each mode.
    No interpolation for unobserved marks. Same denominator across tools.
    Repeated document layouts remain separate from independent articles.
    """
    rd=lambda k:json.loads(raw(name+'/'+k+'.json'))
    fp=lambda k:digest(raw(name+'/'+k))
    spec=rd('registration');first=rd('before')
    proof=rd('ledger/verified')
    books=rd('ledger/public-inputs')
    table=rd('ledger/tables')['hold']
    baseline=json.loads(raw('paragraphD/experiment.json'))
    require(proof['complete']and proof['verified']and spec['registered']==fp('before.json') and proof['plan']==fp('registration.json'),name+' registration')
    require(proof['script']==spec['code']['bind_read.py']and proof['collector']=='3dabfe11d253b4d22f2b4818d8cdf26aff8b84bd9bac89cc2856a1d2bafb339d','reference reader')
    require(spec['reader']==digest(raw('paragraphD/experiment.json'))=='0da8d6e4ddec7ed2d88d712d8ce4b998186bd6c7c9d6d22bf878bbd0f8859873','reflow proof')
    require(spec['code']['bind40_make.py']==baseline['builder']and baseline['base']['qa']==hashes['pf099'],'shared inputs')
    require(spec['apps'][spec['bindings']['pf099']]==hashes['pf099']and spec['apps'][spec['bindings']['pfprobe']]==baseline['staged']['qa'],'apps')
    require(set(spec['tools'])=={'gamma','zotero','margin11','margin','pf099','pfprobe'}and set(spec['selection'])=={'hypothesis','quote'},name+' tool roster')
    require(set(proof['scores'])=={k+'/'+m for k in books for m in spec['tools']}and all(hex64(z)for data in proof['scores'].values()for z in data.values()),'readback ledger')
    for k,file in [('rows','results.csv'),('tables','tables.json'),('locks','public-inputs.json'),('contrasts','contrasts.json')]:
        require(proof[k]==fp('ledger/'+file),'paired ledger '+k)
    require(set(proof['selector'])=={'results.csv','tables.json','records.json','public-inputs.json'},'selector files')
    require(all(fp('selector/final/'+f)==q for f,q in proof['selector'].items()),'selector ledger')
    require(spec['selectorSeal']==fp('selector/before.json')and set(books)==set(rd('selector/final/records'))==set(spec['books']),'all registered titles')
    source=rd('selector/final/public-inputs')
    require(source=={k:dict(size=b['size'],inputs=[b['source'],b['target']],reference=b['truth'])for k,b in books.items()},'same selector inputs')
    got=0;info=table['info'];n=info['positive'];tags={};truth={};expected={}
    require(set(spec['books'])==set(books)and all(spec['books'][k]==b['lock']for k,b in books.items()),name+' observed')
    if name=='bind40':
        selection=rd('chosen')
        require(first['sample']==fp('chosen.json')=='1974115db94a30ea0e36c235ca80584cba96c7ff03daf1ae964cfbc757c88e83','held-out sample')
        ids=selection['selected'];used=set().union(*(set(json.loads(raw(lab+'/chosen.json'))['selected'].values())for lab in ('horizon','field48')))
        require(set(ids)==set(map(str,range(333,373)))and len(set(ids.values()))==40 and not set(ids.values())&used,'fixed sample order')
        require(set(first['books'])=={'ar'+k for k in ids if int(k)not in first['missing']},'all inputs')
        require(set(books)=={k for k,b in first['books'].items() if b['n']},'eligible inputs')
        for k,v in first['books'].items():
            require(k=='ar'+str(v['order'])and ids[str(v['order'])]==v['article'],'article')
            if v['n']:require(books[k]['lock']==v['receipt']and books[k]['size']==v['n'],'article size')
        got=len(first['books'])
    else:
        require(fp('before.json')=='8af9620d0d7d09d6c7e93a15fee287d620dc205e23f7648ce9e3c457d8589a18','conditional test')
        require(first['cases']==spec['books']and len(books)==8 and all(x['size']==18 for x in books.values()),'conditional labels')
        require(all(v['source']==books[k[:-1]+'0']['source']for k,v in books.items()),'same pages')
        got=len(books)
    require(n==sum(x['size']for x in books.values())==info['n'] and len(books)==info['active'],'total positive')
    methods={**table['results'],**rd('selector/final/tables')['hold']['results']}
    require(set(methods)=={'pf099','pf099_all','pfprobe','pfprobe_all','gamma','gamma_plain','gamma_all','zotero','zotero_top',
        'margin11','margin11_top','margin','margin_top','hypothesis','quote'},'mode set')
    checks={};details=defaultdict(lambda:defaultdict(Counter))
    for stream in ['ledger/results.csv','selector/final/results.csv']:
        rows=list(csv.DictReader(io.StringIO(raw(name+'/'+stream).decode('utf8'))))
        if stream.startswith('ledger'):require(len(rows)==proof['n']==13*n,'full output row count')
        else:require(len(rows)==2*n,'full selector rows')
        for row in rows:
            m=row['method'];key=row['id'];title,idx=key.split('/')
            require(title in books and m in methods and row['unique_page']=='1'and row['group']=='hold','known source')
            require(truth.setdefault(key,row['truth'])==row['truth'],'identical range')
            exact=int(row['exact']);placed=int(bool(row['prediction']));mode=row['outcome'];kind=row['kind']
            require(exact==int(row['truth']==row['prediction'])and exact==int(mode=='exact'),'span equality')
            require(key not in checks.setdefault(m,{}),'one vote')
            checks[m][key]=exact
            slices=['total']
            if name=='remit':
                require(1<=int(idx[5:])<=18 and kind==('stable'if int(idx[5:])<=6 else'conditional'),'control type')
                group='reflow'if title[-1]=='1'else'flat'
                slices.extend([group+'/'+kind,group+'/'+kind+'/'+title[2]])
                if stream.startswith('ledger'):
                    tag=row['subclass']
                    require(tags.setdefault(idx,tag)==tag,'conditional subtype')
                    if kind=='conditional':slices.append('tag/'+tag)
            else:
                slices.append(kind)
            state='exact'if exact else'miss'if placed else'fail'if mode=='failed'else'unplaced'
            for subset in slices:
                record=details[subset][m];record['n']+=1;record[state]+=1
                record['withNote']+=int(exact and row['body_ok']=='1')
                record['near']+=int(row['overlap90'])
                record['placed']+=placed
    require(len(truth)==n and Counter(k.split('/')[0]for k in truth)=={k:b['size']for k,b in books.items()},'all notes')
    checksums=rd('ledger/contrasts')
    for m,q in methods.items():
        require(set(checks[m])==set(truth)and q['n']==n,'identical denominators')
        t=details['total'][m]
        for measure in ['exact','miss','fail','near']:
            require(q[measure]==t[measure],'tally '+measure+' '+m)
        require(t['unplaced']==q.get('defer',0)+q.get('block',0)+q.get('noGeom',0),'missing marks')
        for base,comparisons in checksums.items():
            if base==m:continue
            cnt=Counter((checks[base][k],checks[m][k])for k in truth)
            a=comparisons[m]
            require([a[x]for x in ['both','a','b','neither']]==[cnt[u]for u in [(1,1),(1,0),(0,1),(0,0)]],'paired deltas')
    return dict(observed=got,active=len(books),n=n,groups={k:tidy(v)for k,v in details.items()},comparisons=checksums['pfprobe'],sha=baseline['staged'])

def more_paper(raw,hashes):
    """The file reserve is separate from, but uses the same response
    criteria as, the 25 documents used to develop the experimental reader.
    No result in the reserve is used to select or discard a document."""
    rd=lambda k:json.loads(raw('supplement-sheets/'+k+'.json'))
    fp=lambda k:digest(raw('supplement-sheets/'+k+'.json'))
    earlier=json.loads(raw('library/selected.json'))
    sel,received,seen,first,fix,reg,book,pre,build=[rd(k) for k in
        ['selected','received','inspect','targets','catalog-copy','register','public','preflight','implementation']]
    require(fp('preflight')==reg['gate']=='e01179ff755c8895ca4e8425a4504f399f9640a02287ed7ba4e7d10c0c3b735b','reader preflight')
    require(pre['experiment']==fp('implementation')and pre['selection']==fp('selected')and pre['received']==fp('received'),'reader inputs')
    require(pre['earlier']==digest(raw('library/register.json'))and sel['earlier']==digest(raw('library/selected.json')),'reader stages')
    require(fp('register')==book['reg']and fp('selected')==reg['order']==received['sample']and fp('received')==first['parent']==seen['parent'],'reader plan')
    require(fp('targets')==fix['parent']==reg['targets']and fp('catalog-copy')==reg['rebuilt']and fp('inspect')==reg['cohort'],'reader stage ids')
    base=json.loads(raw('library/register.json'))
    require(first['code']==seen['code']==base['source']['second_stage.py']and fix['code']==base['source']['second_catalog.py'],'same generation')
    require(reg['cloner']=='1.26.7'and reg['apps']['pf099']==base['apps']['pf099']and
          build['base']['qa']==hashes['pf099']and build['staged']['qa']==reg['apps']['pf0paper']['qa'],'experimental reader')
    require(reg['methods']==pre['tools']and set(reg['methods'])=={'pf099','pf0paper','gamma','align','cloner','maforn','unique'},'systems')
    methods=set(reg['methods'])|{s+'_all'for s in ('pf099','pf0paper','gamma')}
    require(set(sel['files'])==set(received['entries'])==set(seen['rows'])and len(sel['files'])==31,'paper index')
    used={u['git']for u in earlier['files'].values()}
    repo={};counts=Counter();marks=Counter();books={}
    for h,(n,w)in sel['counts'].items():
        cat=earlier['catalogs'][h]
        sample=[k for k,info in sel['files'].items()if str(info['repo'])==h]
        require(len(sample)==w==min(n,10),'reader sample count')
        stats=Counter(n=n,picked=w)
        for k in sample:
            v=sel['files'][k];e=received['entries'][k];d=seen['rows'][k]
            require(v['git']not in used and re.fullmatch('[0-9a-f]{40}',v['git']),'different source')
            used.add(v['git']);counts[d['status']]+=1
            if 'sha256'in e:
                require(hex64(e['sha256'])and v['url'].startswith('https://raw.githubusercontent.com/'+cat['repo']+'/'+cat['commit']+'/'),'paper path')
                stats.update(download=1,pages=d.get('pages',0))
            else:require(d['status']==e['reason'],'missing receipt')
            if d['status']!='ok':continue
            require(d['n']==total(d['types'])>0 and 0<d['marked']<=d['pages'],'paper objects')
            stats.update(books=1,notes=d['n']);marks.update(d['types']);books[k]=d
        repo[h]=dict(source=cat['repo'],commit=cat['commit'],**stats)
    require(total(counts)==31 and len(repo)==4 and set(books)==set(first['rows']),'paper files')
    expected={k+'-'+m for k in books for m in reg['stages']}
    require(set(reg['tasks'])==set(book['rows'])==expected-set(fix['rejections']),'reader check pairs')
    require(set(fix['rejections'])<=expected and not set(fix['entries'])&set(fix['rejections']),'skipped controls')
    report=_library_views(reg,first,book,fix,books,marks,received,methods,lambda k:str(sel['files'][k]['repo']))
    return dict(archives=repo,selection=dict(counts),types=dict(marks),variants=report,
        unavailable=fix['rejections'],app=build['staged']['original'])

def render_controls(raw):
    specs=json.loads(raw('editionE/tests/controls.json'))
    values=json.loads(raw('editionE/tests/detached.json'))
    first=json.loads(raw('editionE/tests/renders.json'))
    keys={v['name']for v in specs if v['wanted']}
    require(all(v['wanted']==v['automatic']for v in specs),'drawing outcome')
    require(len(keys)==9 and len(specs)==43 and len({v['name']for v in specs})==43,'controls')
    expect={(k,v,n)for k in keys for v in ('PDFium','MuPDF')for n in (72,108,216)}
    require(len(values)==len(first)==len(expect)==54,'appearance checks')
    viewers=defaultdict(Counter)
    for a,b in zip(first,values):
        k,v,n=b['name'],b['viewer'],b['dpi']
        require((k,v,n)in expect and all(a[x]==b[x]for x in a if x!='backgroundDelta')and
            a['backgroundDelta']==b['hiddenDelta'],'retained diagnostics')
        expect.remove((k,v,n))
        require(b['written']>0 and b['original']>0 and min(b['outputDelta'],b['backgroundDelta'],b['blockedInk'],b['peak'])>=0,'reader render')
        views=viewers[v]
        views.update(checks=1,same=int(not b['outputDelta']),clean=int(not b['backgroundDelta']),
            visible=int(bool(b['blockedInk'])),hide=int(bool(b['hiddenDelta'])))
        views['peak']=max(views['peak'],b['peak'])
    return dict(accepted=len(keys),held=len(specs)-len(keys),viewers=tidy(viewers))


def review_again(raw,hashes):
    source=raw('role_rechecks/before.json')
    spec=json.loads(source)
    buf=raw('role_rechecks/audit.json');audit=json.loads(buf)
    require(digest(buf)=='1a6e72a9d0d5150561e9ddab9c5b635fb1320b07b2cb2c30e99c9836e0f9f26f'and digest(source)==audit['plan'],'replay receipts')
    trial=json.loads(raw('paragraphD/experiment.json'))
    require(spec['qa']==dict(pf099=hashes['pf099'],pfprobe=trial['staged']['qa']),'proposal vs release')
    require(Counter(v['trial'] for v in spec['all'].values())==Counter(reviews=16,reviewneg=16),'entries')
    require(set(audit['runs'])=={k+'/'+f for k in spec['qa']for f in spec['all']},'sessions')
    require(all(hex64(r['session'])and hex64(r['score'])for r in audit['runs'].values()),'outputs')
    for k,v in spec['all'].items():
        require(hex64(v['signature'])and hex64(v['reference'])and len(v['pdf'])==2 and all(map(hex64,v['pdf'])),'same pages')
    expected={'reviews':dict(positive=117,negative=685),'reviewneg':dict(positive=267,negative=535)}
    require(set(audit['out'])==set(expected),'threshold group')
    for sample,groups in expected.items():
        record=audit['out'][sample];require(set(record)==set(groups),'review controls')
        for kind,n in groups.items():
            block=record[kind]
            require(set(block)=={base+z for base in spec['qa']for z in ('','_all','_top')},'same methods')
            for k,r in block.items():
                require(r['n']==n and all(type(x)is int and x>=0 for x in r.values()),'observations')
                require(sum(v for t,v in r.items()if t not in ('n','same_body','placed'))==n,'sum statuses')
                require(r['same_body']<=r.get('exact',0)<=r['placed']<=n,'paired placement')
                if kind=='negative':require(r['placed']==r.get('unsafe',0),'availability')
    return audit['out']


def _paired_inputs(raw):
    """Join each additional audit to the unchanged 40-document ledger."""
    rows={}
    for suffix in ('ledger/results.csv','selector/final/results.csv'):
        for r in csv.DictReader(io.StringIO(raw('bind40/'+suffix).decode('utf8'))):
            k=r['id'];m=r['method'];d=rows.setdefault(k,{})
            require(m not in d and r['truth']and r['group']=='hold','duplicate observation')
            d[m]=r
    require(len(rows)==941 and all(len(d)==15 for d in rows.values()),'shared cohort')
    return rows

def page_study(raw):
    f=lambda key:raw('flux-check/'+key)
    config=f('locked.json');spec=json.loads(config);stamp=json.loads(f('proof.json'))
    data=f('rows.csv')
    require(digest(config)==stamp['plan']=='417c4a41365dfb886f911106f4fc48caefbefd1e53e058c42f700568f37bf7dc','locator registration')
    require(stamp['data']==digest(data)and set(stamp['runs'])==set(spec['inputs'])and all(map(hex64,stamp['runs'].values())),'locator measurements')
    study=raw('bind40/selector/before.json')
    require(spec['parent']==digest(study)and spec['previous']==digest(raw('bind40/ledger/results.csv')),'prior files')
    p=json.loads(study)
    require(spec['qa']==p['geometry']and{key:{a:b for a,b in item.items()if a!='map'}for key,item in spec['inputs'].items()}==p['inputs'],'identical inputs')
    pairs=_paired_inputs(raw);obs={};maps=defaultdict(dict)
    for row in csv.DictReader(io.StringIO(data.decode('utf8'))):
        k=row['id'];m=row['method']
        require(k in pairs and m in ('stored','guided')and m not in obs.setdefault(k,{}),'locator keys')
        t=pairs[k]['pf099']['truth'];pred=row['prediction'];issue=row['issue']
        same=int(t==pred)
        require(t==row['truth'] and same==int(row['exact'])==int(row['outcome']=='exact'),'target match')
        require(row['source']=='1'and row['moved']in ('0','1'),'source selection')
        require(int(bool(pred))==int(row['placed'])==int(not issue) and issue in ('','notFound','pageAbsent'),'selector availability')
        if pred:
            page_ok=pred.split('-')[0]==t.split('-')[0]
            require(page_ok==(m=='guided'or row['moved']=='0'),'hint was page only')
        book,case=k.split('/')
        maps[book][case]=int(t.split('-')[0][1:])-1
        obs[k][m]=row
    require(set(obs)==set(pairs)and all(set(x)=={'stored','guided'}for x in obs.values()),'locator rows')
    for book,v in maps.items():
        blob=(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
        require(digest(blob)==spec['inputs'][book]['map'],'page hint reproducibility')
    def summary(entries):
        q=Counter(n=0,page=0,placed=0,exact=0)
        for x in entries:
            q['n']+=1
            if x['prediction']:
                q['placed']+=1
                q['page']+=int(x['prediction'].split('-')[0]==x['truth'].split('-')[0])
                q['exact']+=int(x['exact'])
        return dict(q)
    combined={};alternatives={}
    for move,tag in [('0','same'),('1','moved'),(None,'all')]:
        idx=[]
        for k,v in obs.items():
            a,b=v['guided'],v['stored']
            require(a['moved']==b['moved']and(a['moved']=='1'or a==dict(b,method='guided')),'same page consistency')
            if move is None or move==a['moved']:idx.append(k)
        d=combined[tag]={}
        for m in sorted(next(iter(pairs.values()))):
            d[m]=summary(pairs[k][m]for k in idx)
        for m in ['stored','guided']:
            d[m]=summary(obs[k][m]for k in idx)
        # Diagnostic only, not a realizable combined score.
        for m in ['hypothesis','gamma_all','margin','zotero','quote']:
            transitions=Counter(pairs[k]['pf099_all']['exact']+pairs[k][m]['exact']for k in idx)
            alternatives.setdefault(tag,{})[m]=dict(transitions)
    return dict(results=combined,shared=alternatives,version=spec['revision'])

def equal_review(raw,hashes):
    f=lambda k:raw('review40/'+k)
    pre=f('study.json');s=json.loads(pre);p=json.loads(f('receipt.json'));rows=f('corrections.csv')
    require(p['study']==digest(pre)=='02a7258080ce0596ebb113838261a2573b1013e31cfbd636774b643ff12c54fb','review order')
    require(s['cohort']==digest(raw('bind40/registration.json'))and s['test']==hashes['pf099']and digest(rows)==p['measure'],'review inputs')
    earlier=json.loads(raw('bind40/ledger/verified.json'))['scores']
    files=json.loads(raw('bind40/ledger/public-inputs.json'))
    require(set(s['inputs'])==set(files),'complete case list')
    tools=['pf099','gamma'];history={}
    require(set(p['files'])=={d+'/'+m for m in tools for d in files},'both corrected outputs')
    for m in tools:
        history[m]=h=json.loads(f(m+'-history.json'))
        require(set(h)==set(files),'review log')
        for k,file in files.items():
            src=s['inputs'][k];ref=earlier[k+'/'+m]
            require(src['truth']==file['truth']and src['n']==file['size']and src[m]==[ref['score'],ref['run']],'frozen outputs')
            require(h[k]['ok']and{'all.pdf','flagged.pdf','raw.pdf','suggested.pdf'}==set(h[k]['output']),'pair completion')
            require(all(map(hex64,h[k]['output'].values()))and p['files'][k+'/'+m]=={i:h[k]['output'][i+'.pdf']for i in ['flagged','all']},'reopened files')
    primary=_paired_inputs(raw);stats={m:Counter()for m in tools};seen=set()
    for row in csv.DictReader(io.StringIO(rows.decode('utf8'))):
        k=row['id'];m=row['method']
        require(m in tools and k in primary and(m,k)not in seen,'per-item decision')
        seen.add((m,k));q=stats[m]
        a=primary[k][m if m=='pf099'else'gamma_plain'];b=primary[k][m+'_all']
        inspect,revise=int(not a['prediction']),1-int(b['exact'])
        require((inspect,revise,int(a['exact']))==tuple(int(row[v])for v in ['inspect','replace','automatic']),'decision reproduced')
        q['total']+=1;q['flagged']+=inspect;q['fix']+=revise;q['flagged_fix']+=inspect*revise
        for mode in ['flagged','all']:
            result=row[mode];require(result in ['exact','missing','off'],'export grade')
            if mode=='flagged'and not inspect:require(result==('exact'if a['exact']=='1'and a['body_ok']=='1'else'off'),'unchanged automatic')
            q[mode+'_'+result]+=1
    require(len(seen)==1882 and set(p['stats'])==set(tools)and all(Counter(p['stats'][m])==stats[m]for m in tools),'review totals')
    return {m:{**dict(stats[m]),'priorStops':sum(len(v['status'])for v in history[m].values())}for m in tools}


def reader_recovery(raw,series):
    """Recreate the exact canonical bytes per task. The supervisor did
    not get to replace a partial table or any transfer written to disk."""
    get=lambda k:raw(series+'/'+k+'.json')
    pre=json.loads(get('recovery/before'));post=json.loads(get('recovery/finish'))
    checks=post['checks'];early=pre['prior']
    require(pre['registered']==digest(get('register')) and pre['version']=='1.26.5','isolated reader registration')
    require(pre['grader']=='1add9f4baa48e822add4553c4ab59b4dc1a8ea7e4c104b2e52a3a0f54a78189e'
       and pre['script']=='dbe7c05947a230d226c3f946403aa5e47b80ad5e04e12e631d58a1bb40cfb34b','reader not changed')
    require(post['before']==digest(get('recovery/before')) and post['public']==digest(get('public')),'isolated reader totals')
    rows=json.loads(get('public'))['rows']
    require(set(rows)==set(checks) and set(early)<=set(checks),'every transferred file revisited')
    require(len(early)==(13 if series=='library'else 0),'initial readback coverage')
    for book,v in rows.items():
        compact=(json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True)+'\n').encode()
        result=checks[book]
        require(result['score']==digest(compact) and result['repeat']in (0,1) and hex64(result['log']),'independent recheck '+book)
        if book in early:require(result['score']==early[book],'prior score preserved')
    return dict(n=len(checks),initial=len(early),interrupted=sum(m['repeat']for m in checks.values()),version=pre['version'])


def null_sensitivity(raw,series):
    read=lambda k:json.loads(raw(series+'/'+k+'.json'))
    fp=lambda k:digest(raw(series+'/'+k+'.json'))
    details=read('null-reference/plan');proof=read('null-reference/outcomes')
    papers=read('public')['rows']
    missing={k for k,r in papers.items()if r['results']['unique']['status']=='failed'}
    require(details['before']==fp('register')and proof['plan']==fp('null-reference/plan'),'writer plan')
    require(set(details['items'])==set(proof['cases'])==missing and details['writer']=='6.21.4','null array only')
    require(all(hex64(details[t])for t in ('repair','prior')),'reference builds')
    groups=defaultdict(Counter)
    gamma=read('retry/results')['trials']
    for k,entry in papers.items():
        phase=k.split('-')[1]
        keep=total(entry['keep'])
        for method in ['unique','gamma','gamma_all']:
            target=groups[phase+'/'+method]
            old=entry['results'][method];correction=None
            if method=='unique'and k in missing:
                plan=details['items'][k]
                require(old['error']=='AttributeError'and plan['inputs']==entry['inputs']and plan['source']==old['run'],'same input and failure')
                correction=proof['cases'][k]
            if method!='unique'and old['status']=='failed'and k+'/gamma'in gamma:
                correction=gamma[k+'/gamma']['results'][method]
            candidate=correction if correction is not None else old
            pieces={name:total(candidate.get(name,{}))for name in ('place','full','text','read','double','insert')}
            require(hex64(candidate['run']) and 0<=pieces['full']<=pieces['text']<=pieces['place']<=keep,'additional transfer')
            require(candidate['status']=='ok'and hex64(candidate['pdf'])or candidate['status']in ('empty','failed')and not sum(pieces.values()),'additional writing')
            target.update(**pieces,n=1,keep=keep,before=total(old.get('place',{})),metadata=total(old.get('full',{})),
                changed=int(correction!=None),fixed=int(correction!=None and candidate['status']=='ok'),
                supplied=keep if correction!=None else 0,placed=pieces['place']if correction!=None else 0,
                failed=int(candidate['status']=='failed'))
    return dict(first=len(missing),writer=details['writer'],script=details['repair'],groups=tidy(groups))


def word_development(raw,hashes):
    load=lambda k:json.loads(raw(k))
    top='word-development/'
    observation=load(top+'assessment.json')
    require(observation['settled'] and observation['raw']==digest(raw(top+'paired.json')),'word rows')
    ae,be='englishA','englishB'
    codes={ae:'02ad9eba9a6847538494bea923874545415f7dba12b564d85cc2cfc10a24c019',be:'8159544f2ca191ef65aa38fac19f3703e586fe00de08273fd135716b47b45f5c'}
    trials={};controls={};shared={}
    builds={}
    for trial in [ae,be]:
        paper=trial+'/experiment.json'
        app=load(paper)
        require(codes[trial]==digest(raw(paper))and app['base']['qa']==hashes['pf099'],'word programs')
        builds[trial]=app['staged']
        version='pfword'+trial[-1]
        require(observation['qa'][version]==app['staged']['qa'],'program receipt')
        for scene,n in [('english_smoke',98),('english_compounds',142)]:
            key=trial+'/'+scene+'.json'
            items=load(key)
            require(observation['evidence'][key]==digest(raw(key))and len(items)==len({r['id']for r in items})==n,'word tests')
            for r in items:
                case=scene+'/'+r['id']
                group='positive'if r['mode']=='positive'else('compound'if scene=='english_compounds'else'negative')
                require(shared.setdefault(case,(r['old'],group))==(r['old'],group),'same word control')
                for tool,rec in [(trial,r['now']),('base',r['old'])]:
                    if trial==be and tool=='base':continue
                    require((rec['status']=='same')==rec['written'],'word control decision')
                    controls.setdefault(tool,{}).setdefault(group,Counter()).update(n=1,on=int(rec['written']),
                        good=int(bool(rec['right']and rec['written']and group=='positive')))
    require(controls==observation['artificial']and len(shared)==240,'same synthetic inputs')
    require(observation['app']==builds[be]['qa']and observation['qa']['pf099']==hashes['pf099'],'shared release')
    methods=['pf099','pfwordA','pfwordB']
    study=load(top+'paired.json')
    require(len(study)==len({s['key']for s in study})==1374,'word development shape')
    covered=Counter();summary=defaultdict(Counter);strata=defaultdict(Counter)
    for item in study:
        k=item['key'].split('/')[0]
        covered[k]+=1
        valid=item['ref']
        require(re.fullmatch(r'p[0-9]+-[a-f0-9]{16}',valid),'word reference')
        prev=item['pf099'][0]==valid
        for tool in methods:
            pred,note,error=item[tool]
            require(note in (0,1)and error in (0,1)and not(error and pred),'word file status')
            exact=pred==valid
            summary[tool].update(n=1,placed=int(bool(pred)),exact=int(exact),note=int(bool(note and exact)),failed=int(error),
                gain=int(exact and not prev),loss=int(prev and not exact),off=int(bool(pred)and not exact))
            strata[tool][k]+=int(exact)-int(prev)
    require(len(covered)==72 and summary==observation['results'],'word comparison')
    require(set(observation['inputs'])=={k+'/'+m for k in covered for m in methods},'word paired books')
    inputs=None
    for m in methods:
        file=top+m+'.json';a=load(file)
        require(a['program']==observation['qa'][m]and set(a['files'])==set(covered),'word declared input')
        if inputs is None:inputs=a['files']
        require(a['files']==inputs,'same word PDFs')
        for k in covered:
            doc=observation['inputs'][k+'/'+m]
            require(doc['register']==digest(raw(file))and hex64(doc['receipt'])and hex64(doc['grade']),'word check')
    current=summary['pfwordB'];bad=controls[be]
    ready=bool(current['placed']==current['note'] and current['gain'] and not(current['loss']or current['failed']or summary['pf099']['failed'])
            and bad['positive']['on']==bad['positive']['good']>0 and bad['negative']['on']==bad['compound']['on']==0)
    require(ready==observation['eligible'],'eligibility before the independent study')
    return dict(controls={k:tidy(y)for k,y in controls.items()},stats=tidy(summary),books=len(covered),
        gains={k:sum(d>0 for d in v.values())for k,v in strata.items()},losses={k:sum(d<0 for d in v.values())for k,v in strata.items()},
        eligible=ready,builds=builds)


def conference_record(raw,hashes,eligible,measure=False):
    """Validate selection, input identities, methods, task counts,
    document-level variation and every mode on the same paper ranges.
    Keep unknown placements, positional-only predictors and file writers distinct."""
    import random
    root='proceedings/'
    read=lambda n:json.loads(raw(root+n+'.json'))
    fp=lambda n:digest(raw(root+n+'.json'))
    catalog=json.loads(raw('acl-catalog.json'))
    decision=read('selection')
    require(catalog['commit']=='e338cafdb85b80593a280a03b1a7ad5ba6a8764d'and
            decision['sources']['acl-catalog.json']==digest(raw('acl-catalog.json')),'anthology snapshot')
    require(fp('selection')=='72f66f3bb8283ab361214faf1a458143bddbdb76d214c9a2fa027745db0711f5','selection before procuring files')
    obtained=read('received')
    require(obtained['cohort']==fp('selection')and set(decision['choices'])==set(obtained['entries']),'download shape')
    sources=['2024.acl','2024.emnlp','2025.acl','2025.emnlp']
    seen=set();tags={}
    for j,label in enumerate(sources):
        c=catalog['catalog'][label]
        rows=sorted(c['rows'])
        require(len(rows)==decision['counts'][label],'candidate count')
        for i in range(8):
            k='ac'+str(j)+str(i)
            num,v,w=rows[(2*i+1)*len(rows)//16]
            article=label+'-'+c['volume']+'.'+str(num)
            require(decision['choices'][k]==dict(article=article,checks=[v,w]),'systematic sample')
            versions=obtained['entries'][k]
            require(len(versions)==2 and all(s['status']=='ok'and s['url']=='https://aclanthology.org/'+article+'v'+str(n)+'.pdf'and
                     hex64(s['sha256'])and s['size']>0 for n,s in enumerate(versions,1)),'two editions')
            tags[k]=article
            seen.add(k)
    require(len(seen)==len(obtained['entries'])==32 and read('reference')['source']==fp('received'),'immutable downloads')
    initial=read('inputs');panel=read('combined')
    fix=read('delimiter/plan')
    require(fp('inputs')==fix['initial']=='e08e93d4bf22bf79eb3a461b3c747375f117dbf4639d2f28029aa4d6855f596f'
        and panel['plan']==initial['plan']==fp('reference')and fp('delimiter/plan')==panel['supplement'],'delimiter followup')
    require(seen==set(panel['books'])==set(initial['books'])and len(fix['keys'])==6,'all selected pairs considered')
    refs=panel['books'];recovered=set(fix['keys']);nul=set()
    for k in seen:
        if k in recovered:
            require(initial['books'][k]==dict(status='preparation',reason='AssertionError',at=69)
                and refs[k]==read('delimiter/'+k),'reference failure preserved')
            affected=panel['delimiter'][k]
            require(affected['old']['n']+affected['new']['n']>0,'input NUL collision')
            nul.update(k+'/'+tag for d in affected.values()for tag in d['marks'])
        else:require(refs[k]==initial['books'][k],'original paper labels preserved')
    schedule=read('registration')
    require(schedule['registration']==fp('selection')and schedule['prep']==fp('combined')and
          schedule['selectorsLock']==fp('selector/before')and schedule['scripts']['acl_boundary.py']==fix['repair'],'trial receipt')
    require(schedule['apps']['pf099']==hashes['pf099']and schedule['draws']==6000 and schedule['cloner']=='1.26.7','published reference apps')
    require(schedule['evidence']==digest(raw('word-development/assessment.json'))and
        schedule['version']==digest(raw('englishB/experiment.json')),'prespecified word gate')
    if eligible:require(schedule['apps']['pfwordB']==json.loads(raw('englishB/experiment.json'))['staged']['qa'],'word app')
    methods=['pf099','gamma','margin','zotero','margin11','unique','cloner','align','maforn','pdfanno']+(['pfwordB']if eligible else[])
    require(schedule['methods']==methods and schedule['selectors']==['hypothesis','quote'],'all planned engines')
    require({k:y.get('lock')for k,y in refs.items()if y['status']=='ok'}==schedule['books'],'shared paper sets')
    active=set(schedule['books'])
    sizes=Counter()
    for k in active:
        r=refs[k]
        require(hex64(r['truth'])and len(r['input'])==2 and all(hex64(v)for v in r['input'])and total(r['kind'])==r['n'],'reference counts')
        sizes.update(r['kind'])
    levels={'pf099':['pf099','pf099_top','pf099_all'],'gamma':['gamma','gamma_plain','gamma_all'],
            'maforn':['maforn','maforn_plain'],'pdfanno':['pdfanno','pdfanno_plain'],'selector':['hypothesis','quote']}
    if eligible:levels['pfwordB']=['pfwordB','pfwordB_top','pfwordB_all']
    for t in ('margin','zotero','margin11'):levels[t]=[t,t+'_top']
    for t in ('cloner','align','unique'):levels[t]=[t]
    owners={key:group for group,values in levels.items()for key in values}
    proposals=defaultdict(dict);truth={};allitems=defaultdict(dict);counter=defaultdict(Counter);bybook=defaultdict(Counter)
    stamps=read('public/ledger');table=raw(root+'public/positions.csv')
    require(stamps['study']==fp('registration')and stamps['data']==digest(table)and hex64(stamps['reader']),'positions hash')
    require(set(stamps['checks'])=={k+'/'+t for k in active for t in levels},'attempts per method')
    failures=Counter();issues=Counter()
    for case,c in stamps['checks'].items():
        require(hex64(c['source'])and hex64(c['score']),'reopen provenance')
        k,t=case.split('/')
        if not c['ok']:failures[t]+=1
        issues[t]+=total(c['issues'])
    records=csv.DictReader(io.StringIO(table.decode('utf8')))
    require(records.fieldnames=='id method arm kind changed_page truth prediction result overlap90 body source'.split(),'paper location fields')
    buckets=defaultdict(lambda:defaultdict(Counter))
    namecheck=re.compile(r'p-?[0-9]+-[a-f0-9]{16}')
    arms=Counter();pairKinds=defaultdict(Counter);byArm=defaultdict(Counter)
    for d in records:
        key,arm,kind,t=d['id'],d['arm'],d['kind'],d['method']
        k,code=key.split('/')
        mark=int(code.split('-')[1])
        require(t in owners and k in active and code=='case-%04d'%mark and 1<=mark<=refs[k]['n']and key not in allitems[t],'one paper mark per mode')
        want,pred,label=d['truth'],d['prediction'],d['result']
        require(arm in ['short','phrase','line','two','hyphen','change']and (kind=='editorial')==(arm=='change'),'mark strata')
        require(kind in ('printed','joined','editorial','unknown')and
            truth.setdefault(key,(want,arm,kind,d['changed_page']))==(want,arm,kind,d['changed_page']),'same expected glyphs')
        known=kind!='unknown'
        require(bool(want)==known and (not want or namecheck.fullmatch(want))and (pred in ('','multiple')or namecheck.fullmatch(pred)),'position ids')
        require(d['changed_page']in (('0','1')if known else ('',))and d['overlap90']in (('0','1')if known else ('',))
                and d['body']in ('','0','1')and d['source']in ('','0','1'),'paper markers')
        eq=known and pred==want
        require((label=='exact')==eq and not(eq and d['overlap90']!='1'),'same glyphs after reopen')
        require(label in ('exact','defer','failed','blocked','duplicate','page','invalid','disjoint','extra','partial','shift','blank','placed_unknown','no_geometry'),'paper status '+label)
        require(bool(pred)==(label not in ('defer','failed','blocked','no_geometry'))and(label!='placed_unknown'or not known),'candidate presence')
        succeeded=stamps['checks'][k+'/'+owners[t]]['ok']
        if owners[t]!='selector':require((label not in ('failed','blocked'))==succeeded,'missing cases retained')
        proposals[t][key]=pred
        allitems[t][key]=(int(eq),int(bool(pred)),label,int(d['body']=='1'))
        if t=='pf099':
            pairKinds[k][kind]+=1;arms[arm]+=1;byArm[arm][kind]+=1
        groups=[kind]
        if kind=='printed':
            groups.extend(['moved'if d['changed_page']=='1'else'stationary','arm-'+arm,'recover'if k in recovered else'first','source-'+k[2]])
            bybook[t][k]+=int(eq)
        if key in nul:groups.append('nul')
        if label not in ('exact','defer'):counter[t][label]+=1
        for group in groups:
            buckets[group][t].update(n=1,placed=int(bool(pred)),exact=int(eq),wrong=int(bool(pred)and known and not eq),
              near=int(d['overlap90']=='1'),note=int(eq and d['body']=='1'),unknown=int(not known and bool(pred)),
              defer=int(label=='defer'),failed=int(label in ('failed','blocked')),invisible=int(label=='no_geometry'),
              source=int(d['source']=='1'))
    require(all(pairKinds[k]==refs[k]['kind']for k in active),'all reference categories')
    require(set(owners)==set(allitems)and all(set(v)==set(truth)for v in allitems.values()),'every selection measured in each configuration')
    require(len(truth)==total(sizes) and stamps['rows']==len(owners)*len(truth),'complete rows')
    docs=sorted(k for k in active if pairKinds[k]['printed']>0)
    printed=[m for m,g in truth.items()if g[2]=='printed']
    def contrast(first,second):
        v=allitems[first];w=allitems[second]
        delta=Counter();plus=minus=new=avoid=0
        for key in printed:
            k=key.split('/')[0];a,b=v[key],w[key]
            diff=a[0]-b[0]
            delta[k]+=diff;plus+=diff>0;minus+=diff<0
            new+=a[1]>a[0]and b[1]==b[0]
            avoid+=a[1]==a[0]and b[1]>b[0]
        n=len(docs);require(n>0,'at least one known range')
        gains=[delta[k]for k in docs];mass=[pairKinds[k]['printed']for k in docs]
        mean=100*sum(x/y for x,y in zip(gains,mass))/n
        rng=random.Random(291617)
        rep=[]
        for _ in range(schedule['draws']):
            x=y=0
            for __ in range(n):
                j=rng.randrange(n);x+=gains[j];y+=mass[j]
            rep.append(100*x/y)
        rep.sort()
        return dict(win=sum(x>0 for x in gains),loss=sum(x<0 for x in gains),tie=sum(x==0 for x in gains),
              plus=plus,minus=minus,introduced=new,avoided=avoid,books=n,average=round(mean,5),
              lo=round(rep[150],5),hi=round(rep[-151],5),pp=round(100*(plus-minus)/len(printed),5))
    paired={'silent':contrast('pf099','gamma_plain'),'all':contrast('pf099_all','gamma_all')}
    if eligible:
        paired['version']=contrast('pfwordB','pf099')
        paired['versionAll']=contrast('pfwordB_all','pf099_all')
    split=independent_engines(read,fp,stamps,truth,refs,owners,allitems,printed)
    supplemental=supplemental_labels(read,fp,truth,allitems,proposals,namecheck)
    width=conference_width(raw,read,fp,truth,proposals,owners,stamps)if measure else None
    return dict(width=width,split=split,supplemental=supplemental,counts=dict(sizes),arms=dict(arms),types=tidy(byArm),n=len(truth),paperCount=len(active),initial=len(active-recovered),
        corrected=len(active&recovered),nul=len(nul),draws=schedule['draws'],knownDocs=len(docs),
        sessions=len(stamps['checks']),rows=stamps['rows'],papers=tags,paired=paired,group={k:tidy(g)for k,g in buckets.items()},
        byBook=tidy(bybook),errors=tidy(counter),status=dict(failures),issues=dict(issues),ordering=decision['counts'])


def independent_engines(read,fp,stamps,truth,refs,owners,allitems,printed):
    """Separate JS runtimes for every failed shared input. Preserve the
    failed first invocation for each engine as the primary result."""
    first,plan=read('separate/plan'),read('separate-r2/plan')
    response=read('separate-r2/results')
    require(first['cases']==plan['cases']and plan['firstPlan']==fp('separate/plan')and
        plan['cohort']==first['cohort']==fp('registration')and
        response['plan']==fp('separate-r2/plan'),'isolation plan')
    need={k for k,c in stamps['checks'].items()if not c['ok']and k.split('/')[1]in ('zotero','margin11')}
    require(need==set(plan['cases'])==set(response['scores']),'all failed joint calls')
    follow=defaultdict(Counter);errors=Counter();changed=defaultdict(dict)
    for case in sorted(need):
        k,t=case.split('/')
        inputs=plan['cases'][case]
        require(inputs['inputs']==refs[k]['input']and inputs['original']==stamps['checks'][case]['source'],'same engine input')
        trial=response['scores'][case]
        require(hex64(trial['source'])and trial['source']!=inputs['original'],'independent subprocess')
        if not trial['ok']:errors[t]+=1
        for d in trial['rows']:
            key,m=d['id'],d['method']
            require(key.startswith(k+'/')and owners[m]==t and key not in changed[m],'isolation unit')
            require(truth[key]==(d['truth'],d['arm'],d['kind'],str(d['changed_page'])),'same label')
            want,pred,label=d['truth'],d['prediction'],d['result']
            exact=bool(want and pred==want)
            require(exact==(label=='exact') and (label not in ('failed','blocked'))==trial['ok'],'isolated status')
            require(allitems[m][key][2]in ('failed','blocked'),'prior failure')
            changed[m][key]=(int(exact),int(bool(pred)),label,0)
            if d['kind']=='printed':
                follow[m].update(n=1,placed=int(bool(pred)),exact=int(exact),wrong=int(bool(pred)and not exact),
                                 failed=int(not trial['ok']),defer=int(label=='defer'))
    merged=defaultdict(Counter)
    for m,t in owners.items():
        if t not in ('zotero','margin11'):continue
        require(set(changed[m])=={k for k in truth if k.split('/')[0]+'/'+t in need},'all selections retested')
        for key in printed:
            ok,put,status,_=changed[m].get(key,allitems[m][key])
            merged[m].update(n=1,placed=put,exact=ok,wrong=put-ok,failed=int(status in ('failed','blocked')),defer=int(status=='defer'))
    return dict(engines=len(need),errors=dict(errors),new=tidy(follow),overall=tidy(merged))

def supplemental_labels(read,fp,truth,allitems,proposals,namecheck):
    plan=read('blind/protocol')
    index=read('blind/index')
    images=read('blind/order')
    decisions=read('blind/decisions')
    require(fp('combined')==plan['reference']and hex64(plan['script'])and hex64(plan['policy']),'unaltered papers')
    require(fp('blind/protocol')==index['plan']==decisions['protocol']and decisions['index']==fp('blind/index')
        and decisions['order']==fp('blind/order')and decisions['mechanism']=='in-house image review before position join','review chain')
    checks=index['records'];results=decisions['classes']
    require(set(checks)=={key for key,y in truth.items()if y[2]!='printed'},'supplement cases')
    require(len(set(images))==len(images)and set(images)==set(results)==
        {k for k,v in checks.items()if 'target'in v and not v.get('unseen')},'review coverage')
    review=defaultdict(Counter);groups=defaultdict(list);moved=0
    for key,r in checks.items():
        want,arm,kind,changed=truth[key]
        require(arm==r['arm']and kind==r['kind'],'review arm')
        verdict=results.get(key)
        if want:
            require(kind==r['result']and want==r['target']and str(r['changed'])==changed,'known alternative position')
            allowed=['surface','lexical','inconclusive']if kind=='editorial'else['hyphen','inconclusive']
            if verdict is not None:require(verdict in allowed,'editorial verdict')
            tag=verdict or 'inconclusive'
            groups[kind+'-'+tag].append(key)
            review[kind][tag]+=1
            continue
        require(kind=='unknown','unknown only')
        review['screen'][r['result']]+=1
        if 'target'in r:
            require(namecheck.fullmatch(r['target']) and r['result']=='candidate'and r['length']>=22 and
               r['left']+r['right']+r['focus']==r['length'] and r['focus']>0 and
               (r['lead'] is None or r['lead']>=24) and r['changed']in (0,1),'supplemental target')
            if verdict is not None:require(verdict in ('same','inconclusive'),'exact verdict')
        if verdict=='same':
            groups['extra'].append(key)
            moved+=r['changed']
        else:groups['unresolved'].append(key)
        if 'target'in r:review['visual'][verdict or 'unseen']+=1
    combined={}
    for label,keys in groups.items():
        totals=defaultdict(Counter)
        for m,items in allitems.items():
            for k in keys:
                pred=proposals[m][k]
                ok,placed,status,body=items[k]
                require(bool(placed)==bool(pred),'review assignment')
                exact=label!='unresolved'and pred==checks[k].get('target')
                wrong=label!='unresolved'and placed and not exact
                totals[m].update(n=1,placed=placed,exact=int(exact),wrong=int(wrong),defer=int(status=='defer'),
                    failed=int(status in ('failed','blocked')),invisible=int(status=='no_geometry'))
        combined[label]=tidy(totals)
    return dict(visual=len(images),screen=tidy(review),sizes={k:len(v)for k,v in groups.items()},moved=moved,groups=combined)


def conference_width(raw,read,fp,truth,proposals,owners,stamps):
    """Second read of the same 32 pairs. The primary metric never changes."""
    root='proceedings/sensitivity/'
    label='sensitivity/'
    auto=['pf099','pfwordB','gamma_plain']
    signature=fp(label+'criteria')
    plan=read(label+'criteria')
    require(signature=='38599d1c534db51f7b873bbd730f08f2097d90760df9f3c74ebc84f3b8252bbf'and
        plan['study']==fp('registration')and plan['review']==fp('blind/decisions')and plan['auto']==auto and
        set(plan['tools'])==set(owners.values()),'identical range inputs')
    mark=read(label+'receipt')
    table=raw(root+'ranges.csv')
    require(mark['data']==digest(table)and mark['plan']==signature and
        mark['sessions']=={k:c['score']for k,c in stamps['checks'].items()},'reopened position files')
    screened=read(label+'review')
    choices=read(label+'judgment')
    require(choices['plan']==screened['plan']==signature and choices['review']==fp(label+'review')and
        fp(label+'judgment')=='04f50e8a3f7c0917174653bd6e355acc788e424198a5051246deb31c40a61048','signed review of automatic outputs')
    original=read('blind/index')['records']
    note=read('blind/decisions')['classes']
    primary={(r['method'],r['id']):r['overlap90'] for r in csv.DictReader(io.StringIO(raw('proceedings/public/positions.csv').decode()))}
    missing={};samples=set()
    results=defaultdict(lambda:defaultdict(Counter))
    review=defaultdict(Counter)
    page=lambda k:k.rsplit('-',1)[0]
    for key,(target,arm,kind,moved) in truth.items():
        if kind=='unknown'and note.get(key)=='same':
            kind='extra'
            target=original[key]['target']
        for t,entries in proposals.items():
            pred=entries[key]
            if not target:
                if t in auto and pred and pred!='multiple':
                    k=key+'/'+pred
                    samples.add(k)
                    review[t][choices['verdicts'][k]]+=1
                continue
            obs=results[kind][t]
            obs['n']+=1
            if pred:obs['placed']+=1
            if pred==target:
                obs.update(exact=1,overlap=1)
            elif pred and pred!='multiple'and page(pred)==page(target):
                missing[t,key]=(pred,kind)
            elif kind!='extra':require(primary[t,key]=='0','near requires an observed location on the right page')
    require(samples==set(screened['cases'])==set(choices['verdicts']),'every proposed unknown region')
    keyfunc=lambda name:hashlib.sha256(('extra positions 32903 / '+name).encode()).hexdigest()
    for i,k in enumerate(sorted(samples,key=keyfunc),1):
        z=screened['cases'][k]
        verdict=choices['verdicts'][k]
        require(z['number']==i and verdict in ('same','range','different','edited','unclear')and
            (verdict!='same'or z['literal'])and(z['image']or verdict=='unclear'),'position review labels')
    rows=csv.reader(io.StringIO(table.decode()))
    require(next(rows)=='id method prediction expected observed common shared_letters zero blank visible same_text'.split()and
        len(missing)==mark['observations'],'range counts')
    consistency={}
    for key,t,p,*row in rows:
        pred,kind=missing.pop((t,key))
        n,m,i,h,z,b,v,same=map(int,row)
        require(p==pred and n>0 and 0<=h<=i<=min(n,m) and min(z,b,v)>=0 and
            z+b+v==n+m-2*i and same in [0,1]and consistency.setdefault((key,p),row)==row,'symmetric range difference')
        ratio=int(20*i>=9*(n+m))
        if kind!='extra':require(int(primary[t,key])==ratio,'initial overlap classification')
        obs=results[kind][t]
        obs.update(compared=1,overlap=ratio,spaces=int(h>0 and v==0),zero=int(h>0 and v+b==0),same=same,
            visible=int(v>0),one=int(v==1),less=int(v==1 and i==m),more=int(v==1 and i==n),
            far=int(not ratio),closeVisible=int(v>0 and ratio))
    require(not missing,'all range observations')
    return dict(glyphs={k:tidy(v)for k,v in results.items()},n=mark['observations'],u=len(samples),
        inspection=tidy(review),verdicts=dict(Counter(choices['verdicts'].values())))


def mounted_followup(raw,source,reader=False,printed=False,plate=False,guard=False):
    """Third-party PDFs, only compare the locked applications."""
    import random
    read=lambda k:json.loads(raw(k+'.json'))
    fp=lambda k:digest(raw(k+'.json'))
    rule='guard-study'if guard else'plate-study'if plate else'print-study'if printed else'policy-study'if reader else'form-study'
    method='pf0guard'if guard else'pf0plate'if plate else'pf0print'if printed else'pf0reader'if reader else'pf0form'
    study=read(rule);signature=fp(rule)
    arm=study['arms'][source]
    if guard:
        require(signature=='d1510c84b524dca4138a6ce51f661f596a1ad12262f75567d8e4b735d42ed2fc'and
            study['trial']==read('guard-cues/plan')['images']['qa']and
            study['release']==read('guard-cues/plan')['images']['dist']and study['primary']==['descriptive','all'],'guard repeat')
    elif plate:
        require(signature=='fcc05f082a287095932ff7cfb869f5e068339c76a1c7a4459901c4fd343cb3cc'
            and study['trial']==read('plate-cues/plan')['images']['qa']and
            study['release']==read('plate-cues/plan')['images']['dist']and study['primary']==['descriptive','all'],'plate follow-up')
    elif printed:
        require(signature=='bf158949403077d3ae9817e794fc825ff252bf0a2fb99bd8578cf96a101400ed'
            and study['trial']==read('print-cues/plan')['images']['qa']and
            study['release']==read('print-cues/plan')['images']['dist']and study['primary']==['descriptive','all'],'print extension')
    elif reader:
        require(signature=='ed91e4ed17ec2ffb8c64bbcdfd442d1de6563e36659e2b6c69129762b95270fb'
            and study['trial']==fp('reader-study-B/plan')and study['primary']==['descriptive','all'],'policy extension')
    else:
        request='routeE/experiment'
        require(signature=='a94fb8135f15a7f4bc3e9596402e77b64a172683310dc30d5e1d4a0ba5a4708b'and
            study['trial']==fp(request)and study['primary']==['supplement-sheets','inset','raw','full'],'sealed extension')
        require(read(request)['base']==read('editionE/experiment')['staged'],'form app chain')
    require(hex64(arm['experiment']),'extension instrumented')
    before=read(source+'/register');first=read(source+'/public')
    batch=read(source+('/guard-follow/comparison'if guard else'/plate-follow/comparison'if plate else'/print-follow/comparison'if printed else'/policy-follow/comparison'if reader else'/mount-follow/comparison'))
    require(arm['input']==fp(source+'/register')==first['reg']and arm['base']==before['apps']['pf099'],'same reader inputs')
    require(batch['study']==signature and arm['cases']==len(batch['rows'])and
        set(batch['rows'])==set(first['rows'])==set(before['tasks']),'same tasks')
    out=defaultdict(Counter);types=defaultdict(lambda:defaultdict(Counter))
    changes=defaultdict(list)
    for key,new in sorted(batch['rows'].items()):
        prev=first['rows'][key];name,phase=key.split('-');n=total(prev['keep'])
        require(new['inputs']==prev['inputs']==before['tasks'][key]and new['n']==n and new['study']==signature,'shared inputs')
        require(set(new['results'])=={method,method+'_all'}and new['results'][method]['run']==new['results'][method+'_all']['run'],'outputs')
        for mode,suffix in [('raw',''),('suggested','_all')]:
            a=prev['results']['pf099'+suffix]
            b=new['results'][method+suffix]
            require(new['reference']==a['run'] and b['run']!=a['run']and hex64(b['run']),'output independence')
            require(b['status']in ('ok','empty','failed') and b['seconds']>=0,'extension status')
            success=b['status']=='ok'
            if success:require(hex64(b['pdf'])and 0<b['selected']<=b['offered'],'extension export')
            elif b['status']=='empty':require(b['selected']==0 and b['pdf']is None,'empty output')
            left=set(new['before'][mode]);right=set(new['after'][mode])
            require(len(left)==len(new['before'][mode])==total(a.get('full',{})) and
                    len(right)==len(new['after'][mode])==total(b.get('full',{})) and
                    (left|right)<=set(range(1,n+1)),'matched slots')
            fields='read place full text drawn insert double'.split()
            require(all((v in b)==success for v in fields),'measured output')
            index=phase+'/'+mode
            c=out[index]
            c.update(keep=n,books=1,gain=len(right-left),loss=len(left-right),both=len(left&right),missing=n-len(left|right),
                    better=int(len(right)>len(left)),worse=int(len(right)<len(left)),tie=int(len(right)==len(left)))
            changes[index].append([n,len(right)-len(left)])
            for z,obs in (('new',b),('old',a)):
                agg={v:total(obs.get(v,{}))for v in fields}
                c.update({z+'_'+v:value for v,value in agg.items()})
                c.update({z+'_'+obs['status']:1,z+'_unmatched':agg['read']-agg['place'],
                    z+'_skipped':n if obs['status']=='failed'else 0,z+'_repaired':int(bool(obs.get('readerRepair'))),z+'_background':int(bool(obs.get('background')))})
                for kind in set(prev['original']).union(*(set(obs.get(t,{}))for t in fields)):
                    metrics={v:obs.get(v,{}).get(kind,0)for v in fields}
                    require(all(type(q)==int and q>=0 for q in metrics.values()),'verification counts')
                    require(metrics['drawn']<=prev['visible'].get(kind,0)and
                        metrics['drawn']<=metrics['full']<=metrics['text']<=metrics['place']<=prev['keep'].get(kind,0)and
                        metrics['read']>=metrics['place']+metrics['insert']+metrics['double'],'verification bounds')
                    if obs['status']=='failed':types[index][kind][z+'_skipped']+=prev['keep'].get(kind,0)
                    types[index][kind].update({z+'_'+t:v for t,v in metrics.items()})
            for kind,nk in prev['keep'].items():types[index][kind]['keep']+=nk
            old=max(0,total(a.get('read',{}))-total(a.get('place',{})))
            current=max(0,total(b.get('read',{}))-total(b.get('place',{})))
            c.update(unmatchedIncrease=max(0,current-old),unmatchedDecrease=max(0,old-current))
    main=changes['inset/raw']
    gen=random.Random(493811)
    # Paired by paper. This interval does not correct for author clustering.
    rev=[]
    for _ in range(6000):
        lot=gen.choices(main,k=len(main))
        mass=sum(n for n,_ in lot)
        if mass:rev.append(100*sum(d for _,d in lot)/mass)
    rev.sort()
    require(len(rev)==6000,'nonempty primary')
    return dict(summary=tidy(out),types={k:tidy(v)for k,v in types.items()},documents=len(main),
        lo=round(rev[150],3),hi=round(rev[-151],3),average=round(100*sum(d/n for n,d in main)/len(main),3))


def physical_tests(raw):
    folder='physical02/'
    load=lambda name:json.loads(raw(folder+name+'.json'))
    sha=lambda name:digest(raw(folder+name+'.json'))
    condition=load('conditions');report=load('checked');paint=load('paint')
    require(sha('conditions')==report['conditions']=='5773f72d5e117fcf895679c5b6492d534d92d9663c39eca39c6ac308e5e97263','physical page study')
    require(sha('checked')==paint['source']=='38d2f758c03c1888dd3a8ded3907493d83dc7cb09b5c266767d9be44d11f928f'
        and sha('paint')=='12a2a96e920dcb7f563eaffe889e47e288f468c50fc79dc2a8351bb13d63413f','second viewer checks')
    require(set(report['outputs'])==set(paint['results'])=={'base','form'},'two print variants')
    result={}
    for label,arm in report['outputs'].items():
        proof=load(label);fixtures=condition['pairs'];repeat=paint['results'][label]
        require(proof['conditions']==sha('conditions')and proof['image']==condition['image'][label]and sha(label)==arm['proof'],'repeat exact image')
        require(set(arm['rows'])==set(fixtures)==set(proof['rows']),'page test matrix')
        groups=defaultdict(Counter);meta=Counter();flags={};delta={}
        require(set(repeat)=={k for k,o in arm['rows'].items()if o['pdf']},'all exports in both readers')
        for k,r in arm['rows'].items():
            p=fixtures[k]
            require(not r['error']and all(r[key]==v for key,v in proof['rows'][k].items()),'reopen same bytes')
            g=p['group'];groups[g].update(n=1,wrote=int(bool(r['pdf'])))
            require(g in ('regular','inspect','reject')and k==p['kind']+'-'+p['change'],'page test labels')
            if not r['pdf']:continue
            require(hex64(r['pdf'])and 'check'in r,'writer receipt')
            c,z=r['check'],repeat[k]
            require(z['count']>=1 and all(isinstance(z[key],list)and len(z[key])==2 and all(isinstance(v,int)and v>=0 for v in z[key])for key in ('direct','remove','pdfium')),'render deltas')
            meta.update(exports=1,repair=int(c['repair']),fields=int(z['metadata']),earlier=int(c['old']),page=int(c['fromPage']),
                flags=len(z['flags']),off=int(bool(z['direct'][0])),bare=int(bool(z['remove'][0])),pdfium=int(bool(z['pdfium'][0])))
            meta['channel']=max(meta['channel'],z['direct'][1])
            if z['flags']:flags[k]=z['flags']
            if g=='regular':
                require('delta'in c and c['delta']>=0,'regular position')
                delta[k]=dict(edges=c['delta'],center=c.get('center'))
        require({k:v['n']for k,v in groups.items()}==dict(regular=12,inspect=48,reject=36),'96 controls per build')
        result[label]=dict(groups=tidy(groups),metadata=dict(meta),flags=flags,delta=delta)
    return result

def glyph_checks(raw,tag,which):
    read=lambda name:json.loads(raw(name+'.json'))
    sha=lambda name:digest(raw(name+'.json'))
    design=read('surfaces/design')
    lock=sha('surfaces/design');before=tag+'/public';start=sha(before)
    require(lock=='179aae8f0b30691f3d5780562a849b59f9c6d24fc58fd36c8bf4552286a50125'and design['form']==sha('form-study')and
         design['main'][tag]==start,'source character check specification')
    old='inset-issues/'+tag+'-pf099/observed'
    require(sha(old)==design['diagnostics'][tag]and read(old)['input']==start,'initial disagreements')
    diag=read(old)['positions']
    current=before if which=='first'else tag+'/mount-follow/comparison'
    src=read(current)['rows'];study=read('surfaces/'+tag+'-'+which+'/verified')
    ids={k for k in src if k.endswith('-inset')}
    require(study['design']==lock and set(study['entries'])==ids,'all inset exports')
    out=defaultdict(Counter);data=Counter();examples=[]
    content=sha(current)
    for b,y in study['entries'].items():
        cases=src[b]['results']
        require(y['design']==lock and y['book']==b and y['set']==tag and y['input']==content,'sealed groups')
        require(set(cases)==set(y['observed']),'all methods paired')
        data.update(docs=1,source=y['raw'],projected=y['transformed'],skipped=y['altered'])
        for name,r in y['observed'].items():
            orig=cases[name]
            require(r['state']==orig['status']and r['run']==orig['run'],'same readback')
            require(r['state']in ('ok','failed','empty'),'scored crash vs no export')
            s=out[name];s.update(n=1,failed=int(r['state']=='failed'),empty=int(r['state']=='empty'))
            if r['state']!='ok':continue
            require(r['pdf']==orig['pdf']and r['initial']==total(orig['full'])and r['seen']==total(orig['read']),'unchanged primary score')
            require(0<=r['initial']<=r['seen'],'one-to-one')
            s.update(initial=r['initial'],seen=r['seen'])
            for mode in ['paper','projected']:
                plus=r[mode+'Plus'];minus=r[mode+'Minus']
                require(0<=plus<=r[mode]<=r['seen']and 0<=minus<=r['initial']and r[mode]-r['initial']==plus-minus,
                    'paired score adjustment')
                for col in [mode,mode+'Plus',mode+'Minus']:s[col]+=r[col]
        ex=y['diagnostics']
        if which=='first':
            require(sorted(x['ordinal']for x in ex.values())==sorted(x['slot']for x in diag.get(b,[])),'all gaps explained or explicitly unknown')
        for i,v in sorted(ex.items()):
            if v.get('absent'):
                data['unreadable']+=1;continue
            require(v['source']-v['target']==v['miss']-v['extra']and min(v['miss'],v['extra'])>=0,'ordinal range counts')
            data.update(checked=1,identical=int(v['miss']==v['extra']==0),miss=v['miss'],extra=v['extra'])
            examples.append([b,v['source'],v['target'],v['miss'],v['extra']])
    return dict(data=dict(data),methods=tidy(out),examples=examples)

def guide_report(raw):
    root='guides-cn/'
    read=lambda n:json.loads(raw(root+n+'.json'))
    fp=lambda n:digest(raw(root+n+'.json'))
    choice=read('selection')
    received=read('received')
    require(fp('selection')==received['selection']=='9e22131fe5e605afee765cde9c1d101f2e645296d430a34ad0fb181d0ba411e5'
        and set(choice['books'])==set(received['retrieved'])and len(choice['books'])==19,'declared language guides')
    require(fp('combined')=='dec377c77902d6bf58fa98e00b468f58f12bdd7c1cddec12d5d6d54120c269d0'
        and fp('reference')==read('combined')['plan']and fp('received')==read('reference')['source'],'reference chain')
    require(fp('registration')=='e6d509dbabffdeeb3bf8ff87b87dcf63897fc3b77e905167b463e7478d27ab35'
        and fp('comparison/han')=='a9fb240c1f041e5ee6b6a7174e8bbdd0cd3f566cae3bde2eebac1e4402ed3b86','registered corpus and script')
    refs=read('combined')['books'];schedule=read('registration')
    require(set(choice['pairs'])==set(refs)and len(refs)==14,'declared pairs')
    for tag,codes in choice['pairs'].items():
        rows=[received['retrieved'][name]for name in codes]
        require(len(rows)==2 and (all(x['status']=='pdf'and hex64(x['sha'])for x in rows)==(refs[tag]['status']=='ok')),
            'available pairs')
    require(refs['zh01']['status']=='missing' and len(schedule['books'])==13 and schedule['cloner']=='1.26.7'
        and fp('combined')==schedule['prep']and fp('selector/before')==schedule['selectorsLock']and fp('selection')==schedule['registration'],'all book trials')
    script=read('comparison/han')
    require(script['source']==fp('combined')and set(script['hasHan'].values())=={0,1},'detect actual script on source')
    methods=['pf099','gamma','margin','zotero','margin11','unique','cloner','align','maforn','pdfanno']
    require(schedule['methods']==methods and schedule['selectors']==['hypothesis','quote'],'all planned engines')
    require({k:y.get('lock')for k,y in refs.items()if y['status']=='ok'}==schedule['books'],'shared guide sets')
    active=set(schedule['books'])
    sizes=Counter()
    for k in active:
        r=refs[k]
        require(hex64(r['truth'])and len(r['input'])==2 and all(hex64(v)for v in r['input'])and total(r['kind'])==r['n'],'reference counts')
        sizes.update(r['kind'])
    levels={'pf099':['pf099','pf099_top','pf099_all'],'gamma':['gamma','gamma_plain','gamma_all'],
            'maforn':['maforn','maforn_plain'],'pdfanno':['pdfanno','pdfanno_plain'],'selector':['hypothesis','quote']}
    for t in ('margin','zotero','margin11'):levels[t]=[t,t+'_top']
    for t in ('cloner','align','unique'):levels[t]=[t]
    owners={key:group for group,values in levels.items()for key in values}
    proposals=defaultdict(dict);truth={};allitems=defaultdict(dict);counter=defaultdict(Counter);bybook=defaultdict(Counter)
    stamps=read('public/ledger');table=raw(root+'public/positions.csv')
    require(stamps['study']==fp('registration')and stamps['data']==digest(table)and hex64(stamps['reader']),'positions hash')
    require(set(stamps['checks'])=={k+'/'+t for k in active for t in levels},'attempts per method')
    failures=Counter();issues=Counter()
    for case,c in stamps['checks'].items():
        require(hex64(c['source'])and hex64(c['score']),'reopen provenance')
        k,t=case.split('/')
        if not c['ok']:failures[t]+=1
        issues[t]+=total(c['issues'])
    records=csv.DictReader(io.StringIO(table.decode('utf8')))
    require(records.fieldnames=='id method arm kind changed_page truth prediction result overlap90 body source'.split(),'guide location fields')
    buckets=defaultdict(lambda:defaultdict(Counter))
    namecheck=re.compile(r'p-?[0-9]+-[a-f0-9]{16}')
    arms=Counter();pairKinds=defaultdict(Counter);byArm=defaultdict(Counter)
    for d in records:
        key,arm,kind,t=d['id'],d['arm'],d['kind'],d['method']
        k,code=key.split('/')
        mark=int(code.split('-')[1])
        require(t in owners and k in active and code=='case-%04d'%mark and 1<=mark<=refs[k]['n']and key not in allitems[t],'one guide mark per mode')
        want,pred,label=d['truth'],d['prediction'],d['result']
        require(arm in ['short','phrase','line','han','number','change']and (kind=='editorial')==(arm=='change'),'mark strata')
        require(kind in ('printed','shorter','editorial','unknown')and
            truth.setdefault(key,(want,arm,kind,d['changed_page']))==(want,arm,kind,d['changed_page']),'same expected glyphs')
        known=kind!='unknown'
        require(bool(want)==known and (not want or namecheck.fullmatch(want))and (pred in ('','multiple')or namecheck.fullmatch(pred)),'position ids')
        require(d['changed_page']in (('0','1')if known else ('',))and d['overlap90']in (('0','1')if known else ('',))
                and d['body']in ('','0','1')and d['source']in ('','0','1'),'guide markers')
        eq=known and pred==want
        require((label=='exact')==eq and not(eq and d['overlap90']!='1'),'same glyphs after reopen')
        require(label in ('exact','defer','failed','blocked','duplicate','page','invalid','disjoint','extra','partial','shift','blank','placed_unknown','no_geometry'),'guide status '+label)
        require(bool(pred)==(label not in ('defer','failed','blocked','no_geometry'))and(label!='placed_unknown'or not known),'candidate presence')
        succeeded=stamps['checks'][k+'/'+owners[t]]['ok']
        if owners[t]!='selector':require((label not in ('failed','blocked'))==succeeded,'missing cases retained')
        proposals[t][key]=pred
        allitems[t][key]=(int(eq),int(bool(pred)),label,int(d['body']=='1'))
        if t=='pf099':
            pairKinds[k][kind]+=1;arms[arm]+=1;byArm[arm][kind]+=1
        han='hasHan' if script['hasHan'][key]else 'noHan'
        groups=[kind,'all-'+han]
        if kind in ('printed','shorter'):
            groups.extend(['original','moved'if d['changed_page']=='1'else'stationary','arm-'+arm,'family-'+k[2],han,'pair-'+k])
            bybook[t][k]+=int(eq)
        if label not in ('exact','defer'):counter[t][label]+=1
        if kind=='unknown':groups.append('open-'+han)
        for group in groups:
            buckets[group][t].update(n=1,placed=int(bool(pred)),exact=int(eq),wrong=int(bool(pred)and known and not eq),
              near=int(d['overlap90']=='1'),note=int(eq and d['body']=='1'),unknown=int(not known and bool(pred)),
              defer=int(label=='defer'),failed=int(label in ('failed','blocked')),invisible=int(label=='no_geometry'),
              source=int(d['source']=='1'))
    require(all(pairKinds[k]==refs[k]['kind']for k in active),'all reference categories')
    require(set(owners)==set(allitems)and all(set(v)==set(truth)for v in allitems.values()),'every selection measured in each configuration')
    require(len(truth)==total(sizes) and stamps['rows']==len(owners)*len(truth),'complete rows')

    require(set(script['hasHan'])==set(truth)and len(truth)==2175 and sum(script['hasHan'].values())==1072,'source Han base')
    design=read('comparison/design');plan=read('comparison/screen');audit=read('comparison/checked')
    require(design['inputs']==fp('combined')and design['roster']==fp('registration')and fp('comparison/design')==plan['rules']
        and audit['inputs']==fp('comparison/screen')=='3d082716399f061613c0fd6435fc59a9696b10107fc62acf6fb84d9df8eb0017'
        and fp('comparison/checked')=='05af4bd8aa20e524a15c45123f7fae4bd44d67dd72c34727854dc2bcae54f0c9','blind guide checks')
    labels=plan['labels'];marks=audit['judgments']
    require(len(marks)==len(plan['order'])==137 and set(marks)==set(plan['order'])<=set(labels)
        and {key for key,val in truth.items()if val[2]=='unknown'}<set(labels)<=set(truth),'all unresolved cases audited')
    checks=defaultdict(Counter);basisCount=Counter()
    for key,v in labels.items():
        correct,a,kind,page=truth[key]
        basis=v['basis'];basisCount[basis]+=1
        require(kind==v['first']and a==v['arm'],'audit categories')
        if key in marks:checks[basis].update([marks[key]])
        if kind!='unknown':
            require(basis==kind and correct==v['target']and int(page)==int(v['moved']),'known controls kept')
            continue
        if basis=='unknown':require('target'not in v and key not in marks,'missing targets retained')
        else:
            require(basis in ('context','layout')and namecheck.fullmatch(v['target']),'additional unconfirmed checks')
        for t,o in proposals.items():
            pred=o[key];flag=allitems[t][key][2];body=allitems[t][key][3]
            exact=int(bool(pred) and pred==v.get('target'))
            for g in [basis if basis!='unknown'else 'unresolved']+(['seen-same']if marks.get(key)=='same'else[]):
                buckets[g][t].update(n=1,placed=int(bool(pred)),exact=exact,wrong=int(bool(pred)and basis!='unknown'and not exact),
                    note=int(exact and body),defer=int(flag=='defer'),failed=int(flag in ('failed','blocked')),invisible=int(flag=='no_geometry'),
                    unknown=int(basis=='unknown'and bool(pred)))
    require(basisCount==dict(unknown=731,layout=27,context=395,printed=26,shorter=25,editorial=17),'all control genres')
    require(marks.get('zh31/case-0009')=='same'and labels['zh31/case-0009']['basis']=='editorial','transposed letters retained')
    for t,r in buckets['original'].items():
        require(r['n']==995 and r['exact']+r['wrong']+r['defer']+r['failed']+r['invisible']==r['n'],'all verified marks')
    return dict(available=len(active),series=len(choice['pairs']),kinds=dict(sizes),arms=tidy(byArm),length=len(truth),files=len(choice['books']),
        sources=sum(script['hasHan'].values()),controls=tidy(checks),criteria=dict(basisCount),sessions=len(stamps['checks']),rows=stamps['rows'],
        failures=dict(failures),issues=dict(issues),group={k:tidy(v)for k,v in buckets.items()},modes=owners,errors=tidy(counter),documents=tidy(bybook))

def reader_build_checks(raw,printed=False,plate=False,guard=False):
    key='guard-cues/'if guard else'plate-cues/'if plate else'print-cues/'if printed else'reader-study-B/'
    sha=lambda n:digest(raw(key+n+'.json'))
    read=lambda n:json.loads(raw(key+n+'.json'))
    plan=read('plan');check=read('run');test=read('verified')
    if guard:
        require(sha('verified')=='290a2785e2a143dafba18cf2ece1012d987817bb24246bf1900bf03eeafb115e'
            and sha('run')==test['run']=='b2489fbed60b25fecf2942a3aff0ec4848957a1bda3411477134fecb0943e277'
            and sha('plan')==check['plan']=='34eac4bca0f4d6466b8d4253fb73db37a6c5312b06afa7ae0a8a74a78ab9b3a5','frame controls')
        require(check['image']==plan['images']['qa']=='5b618b7a44c789b1d8271acffc0abe9d2c8402f24ad797395299c2c92aab7915'and
            plan['images']['dist']=='539d98a5ed0e44a4574accc84bd3f248ad8bf297ae0550a859da23cc11a89b90','guard image')
    elif plate:
        require(sha('verified')=='8fabcb21d53f259bad338ee1191b7042f57216ba2ca82d5fb669d4ef341a537c'
            and sha('run')==test['run']=='19801a8de04df92d5ad90f8c6a9dd36fba1faea2f290b2bc456db6aabbbe850f'
            and sha('plan')==check['plan']=='4bb68fd5a121ee403c2444c26de58c094fea1f7cb4d78a9d9317c6db8e6fb978','reprint controls')
        require(check['image']==plan['images']['qa']=='a49a47da96e4f5b0c026698aee78bc9c0415539e9cdf67039d86aca994d92dae'and
            plan['images']['dist']=='047e5595d71aa1de931c3d4c1677aa97b4d6fe658c530048a31cfc76ac49d38c','reprint image')
    elif printed:
        require(sha('verified')=='293905e133d0c2d4b0022cf23aec2b803ff9e75f483be96671c2856b44c22085'
            and sha('run')==test['run']== 'b16fc6abc1f13cda9437b6f383b45c01fd20f31618e86ee6c07f26e220eceb3f'
            and sha('plan')==check['plan']=='ed13af9688c2bdafce25ef461047ab45a92c759b93c185325ae4e473e068c83b','portable print replication')
        require(check['image']==plan['images']['qa']=='83947b0767be7572ae82da0e708eda3a0ffabea1c524f86624e7ee207b63a608'and
            plan['images']['dist']=='008461ee1006bcbb0892c2763b25f9eec36057f3b4f32d2945f1351d8793441c','print app identity')
    else:
        require(sha('verified')=='3f9da5b100a980ed26948218d3bf511acccfb6379950bccb4c7a3dddc2f7c81a'
            and sha('run')==test['run']== 'e48cafb66e0c29bb309ad474be56faa5abc00b4736f38f51860f4c7aff5d65c8'
            and sha('plan')==check['plan']=='0e192c58890757f22ebb6ad25bcbf065c75ea89c31c3f87b201d20d03a72db56','first fully loaded reader trial')
        require(check['image']==plan['images']['qa']=='5224735b39a334a189f4f94cff303ccf4ca5dd30199781e8c40db6ecfd56b19c'and
            plan['images']['dist']=='cd8740b07b2d9a6035131d60b582648909ca673824e2705d027240941e3dbaf2','reader app identity')
    reference=json.loads(raw('physical02/conditions.json'))['pairs']
    require(not test['failed']and set(test['checks'])==set(plan['pairs'])==set(check['rows']),'reader check all conditions')
    counts=Counter();group=defaultdict(Counter);t=Counter()
    for k,z in plan['pairs'].items():
        w=check['rows'][k];v=test['checks'][k]
        require(not w['error']and all(v.values()),'all physical reader checks')
        mode=z['group'];pdf=bool(w['pdf'])
        counts[mode+('/saved'if pdf else'/held')]+=1
        if k in reference:require(reference[k]==z,'exact original assets')
        else:
            require(mode=='flag'and len(z['source'])==2 and all(hex64(n)for n in z['source']),'fifty property controls')
            flag=z['flag'];allow=type(flag)==int and 0<=flag<=1023 and not flag&291
            xf=allow and not flag&(64|128|512)
            require(allow==pdf==z['expect']and xf==bool(w['sidecar'])==z['xml'],'visibility and lock policy')
            if pdf and not xf:
                require(w['edits']=={'content':True,'manual':True},'protected fields and position stay locked')
            if xf:require(v['xmlReading']and hex64(w['sidecar']),'serialized XFDF flag comparison')
            t.update(xfdf=int(xf),protected=int(allow and not xf),withheld=int(not allow))
        if pdf:
            require(hex64(w['pdf'])and all(v[n]for n in ['fields','flags','mu','second']),'reader output compared')
        group[mode].update(n=1,saved=int(pdf))
    require(counts==test['counts']and len(reference)==96 and set(reference)<=set(plan['pairs'])and len(plan['pairs'])==146,'reader fixed grid')
    require(check['cues']==12,'typographical checks')
    return dict(images=plan['images'],groups=tidy(group),visibility=dict(t),tokens=check['cues'])

def clean_surface(raw,tag,series):
    """Full vs position-only analysis with text from the stripped old page."""
    group='clean-pages/'
    read=lambda name:json.loads(raw(name+'.json'))
    fp=lambda name:digest(raw(name+'.json'))
    before=tag+'/public';fix=tag+'/retry/results'
    main=read(group+'study')
    register=fp(group+'study')
    require(main['older']==fp('surfaces/design')and register=='3f0972d2d9c5d763909ef9a34a6b51da28338b47a67c2b01ecfa50e553133bcd'
            and main['original'][tag]==[fp(before),fp(fix)],'page-only sensitivity')
    parent=before if series=='first'else tag+'/mount-follow/comparison'
    proof=fp(parent)
    data=read(parent)['rows'];jobs=read(group+tag+'-'+series+'/verified')
    expected={k for k in data if k.endswith('-inset')}
    require(jobs['design']==register and set(jobs['entries'])==expected,'all documents re-read')
    totals=Counter();modes=defaultdict(Counter);fixed=defaultdict(Counter)
    extra=read(fix)['trials'] if series=='first'else{}
    for name,x in jobs['entries'].items():
        first=data[name]['results']
        require(x['set']==tag and x['reg']==register and x['input']==proof and x['book']==name and x['version']==series,'same set')
        seen={k:y for k,y in first.items()}
        for t,j in extra.items():
            if t.split('/')[0]!=name:continue
            for k,y in j['results'].items():
                require(first[k]['status']=='failed','follow-up only from recorded failures')
                seen['recheck-'+k]=y
        require(set(seen)==set(x['observed']),'reopened output files')
        totals.update(books=1,marked=x['eligible'],skip=x['skipped'])
        for id_,r in x['observed'].items():
            orig=seen[id_]
            later=id_.startswith('recheck-')
            k=id_.removeprefix('recheck-')
            require(r['run']==orig['run']and r['state']==orig['status']in ('ok','empty','failed'),'same attempts')
            v=fixed[k] if later else modes[k]
            v.update(books=1,empty=int(r['state']=='empty'),failed=int(r['state']=='failed'))
            if r['state']!='ok':continue
            require(r['pdf']==orig['pdf']and all(r[n]==total(orig[n])for n in ('place','read','full')),'recomputed file results')
            require(0<=r['full']<=r['place']<=r['read']and 0<=r['cleanFull']<=r['cleanPlace']<=r['read']
                and 0<=r['geometry']<=r['cleanPlace']and 0<=r['literal']<=r['cleanPlace'],'bounds')
            require(r['cleanPlace']==r['place']+r['gained']-r['lost']and r['cleanFull']==r['full']+r['better']-r['worse'],'same slot totals')
            for n in ('read','place','full','cleanPlace','cleanFull','literal','geometry','gained','lost','better','worse'):
                require(isinstance(r[n],int)and r[n]>=0,'nonnegative comparison')
                v[n]+=r[n]
    require(all(v['books']==len(expected)for v in modes.values()),'complete clean comparison')
    return dict(counts=dict(totals),modes=tidy(modes),rechecks=tidy(fixed))

def authorship(raw,tag,series):
    """No strings extracted from comments or authors appear here."""
    origin=tag+'/public'; retry=tag+'/retry/results'
    read=lambda key:json.loads(raw(key+'.json'))
    fp=lambda key:digest(raw(key+'.json'))
    rule=read('retention/protocol')
    reg=fp('retention/protocol')
    require(reg=='0c5113a70674af13a8d2eb83a1cf47e6f274b8ba422d4b8c4afce6335815fc1e'
        and all(fp(tag+'/'+k)==sig for k,sig in rule['records'][tag].items())
        and all(fp(n+'-study')==val for n,val in rule['apps'].items()),'metadata registration')
    base=read(origin)['rows']
    expected={k for k in base if k.endswith('-cover')}
    extension=read(retry)['trials'] if series=='first'else{}
    derivatives={m:read(tag+'/'+d+'-follow/comparison')['rows'] for m,d in (
        ('pf0reader','policy'),('pf0form','mount'))}if series=='later'else{}
    rows=read('retention/'+tag+'-'+series+'/outcome')
    require(rows['registered']==reg and set(rows['records'])==expected,'all matches checked')
    def detail(v,limit):
        size=v.get('n',0)
        require(0<=size<=limit and all(isinstance(x,int)and 0<=x<=size for x in v.values()),'attributes within slots')
        for name in ('note','author'):
            require(sum(v.get(name+k,0)for k in ('Same','Changed','Lost','Added','Blank'))==size,'partitioned fields')
        require(v.get('preserved',0)<=min(v.get(p+'Same',0)+v.get(p+'Blank',0) for p in ('author','note'))
            and all(v.get('sameFlags',0)+v.get(p,0)<=size for p in ('differentPrint','differentLocks')),'flags and fields')
        return size
    def bag():return {k:Counter()for k in ('status','unambiguous','onCommon','baseline')}
    totals=Counter();modes=defaultdict(bag);fixes=defaultdict(bag)
    for key,z in rows['records'].items():
        require(z['key']==key and z['label']==tag and z['reg']==reg and z['phase']==series,'field evidence record')
        src=z['sources'];n=src['n']
        require(n<=z['all']==total(base[key]['keep'])and all(0<=i<=n for i in src.values())and
            src['both']<=min(src['author'],src['note'])and src['author']+src['note']-src['both']<=n,'source counts')
        totals.update(books=1,all=z['all']);totals.update(src)
        initial=base[key]['results']
        runs={m:r for m,r in initial.items()if not m.endswith('_all')} if series=='first'else{'pf099':initial['pf099']}
        for job,a in extension.items():
            name,m=job.split('/')
            if name==key:
                require(initial[m]['status']=='failed','retry attribution')
                runs['retry-'+m]=a['results'][m]
        for m,new in derivatives.items():
            require(new[key]['inputs']==base[key]['inputs']and new[key]['reference']==initial['pf099']['run'],'same source')
            runs[m]=new[key]['results'][m]
        require(set(z['observations'])==set(runs),'tools accounted')
        b=z['observations']['pf099'].get('unambiguous',{})
        for method,rec in z['observations'].items():
            r=runs[method]
            require(rec['run']==r['run']and rec['state']==r['status'],'source export')
            group=fixes if method.startswith('retry-')else modes
            out=group[method.removeprefix('retry-')]
            out['status'].update(books=1);out['status'][r['status']]+=1
            a=rec.get('unambiguous',{})
            if r['status']=='ok':
                require(rec['pdf']==r['pdf']and detail(a,total(r['place']))<=rec['possible']<=n,'same successful copy')
            else:
                require(not a and 'pdf'not in rec,'no fabricated positions')
            common=rec['onCommon'];ref=rec['baseline']
            require(detail(common,a.get('n',0))==detail(ref,b.get('n',0))and
                all(v<=a.get(k,0) for k,v in common.items())and all(v<=b.get(k,0) for k,v in ref.items()),'shared positions')
            if method=='pf099':require(a==common==ref or not(a or common or ref),'reference intersection')
            for k,d in [('unambiguous',a),('onCommon',common),('baseline',ref)]:out[k].update(d)
    require(all(v['status']['books']==len(expected)for v in modes.values()),'all field matches')
    return dict(counts=dict(totals),modes={k:tidy(v)for k,v in modes.items()},rechecks={k:tidy(v)for k,v in fixes.items()})

def document_worker(raw,folder='zotero-study',isolated=False):
    """Reconstruct the post-export PDF and Zotero import totals from sealed rows."""
    known={'zotero-study':('563bdf9d45fe422f623b6e2d2efb5add77702323de1b178a396b0160372baff1',9,8),
        'print-paired':('3455ea3e6e8f3332d4fcd0ae56ae73a6d3c441fd6b22aa944ecb10081ce98a61',9,2),
        'print-holdout':('2a41a5bd4ee4f5d25debecadb640734fe87df013fede360fab74a77e8db30fae',4,10)}
    get=lambda k:raw(('zotero-study' if folder=='print-paired'and k=='inputs'else folder)+'/'+k+'.json')
    design=digest(get('study'))
    lock,nfiles,nmodes=known[folder]
    require(design==lock,'document worker roster')
    study,manifest,scores=[json.loads(get(k)) for k in ('study','inputs','results')]
    require(digest(get('inputs'))==study['inputs']and scores['study']==design and hex64(scores['reader']),'worker verification')
    volumes=manifest['arms'];corpus=manifest['files']
    if folder!='print-holdout':
        require(len(corpus)==20 and sum(total(v['counts']) for v in corpus.values())==17 and
            {k for k,v in corpus.items()if v['counts']}=={'z00','z04','z05','z06'},'reader fixture inventory')
    else:
        require(not corpus and set(volumes)=={'inset','cover','reverse','evidence'}and
            {v['n']for v in volumes.values()}=={96},'new controlled variants')
    require(set(scores['scores'])==set(study['families'])and len(volumes)==nfiles,'import tools')
    if isolated:
        def loadextra(name):return raw('zotero-study/different-workspace/'+name+'.json')
        plan=json.loads(loadextra('plan'));fresh=json.loads(loadextra('checked'))
        require(folder=='zotero-study'and plan['earlier']==digest(get('results'))=='cf9e2ef040bb15dde6ff792a5e0a79edb545d4624c11ce7b2d4845f769e765bd'
            and design==plan['study']and fresh['inputs']==digest(loadextra('plan'))=='419ab405f34d26f6a8351a6a9e6971f3d01dc5cf750b7212e7053b0b26035e89','workspace anchor')
        require(scores['reader']==plan['score'] and plan['groups']==[['dual','z05'],['z06']],'workspace split')
        submitted=scores['scores']['gamma']
        repeated={k:[m for m,v in volumes.items()if m<k and v['inputs'][1]==volumes[k]['inputs'][1]]for k in volumes}
        require(repeated==plan['repeated']and {k for k,v in repeated.items()if v}==set(fresh['scores'])=={'dual','z05','z06'},'same target')
        for j,group in enumerate(plan['groups']):
            require(len(group)==len({volumes[k]['inputs'][1]for k in group}),'different targets')
            for k in group:
                v=fresh['scores'][k]
                require(submitted[k]['attempt']['failure']=='http409'and not submitted[k]['attempt']['success']
                    and v['attempt']['extra']==fresh['inputs']and v['attempt']['group']==j,'detached retry')
                submitted[k]=v
    stages={}
    for mode,methods in study['families'].items():
        runs=scores['scores'][mode]
        require(set(runs)==set(volumes),'every reader file')
        for name,v in runs.items():
            record=v['attempt']; spec=volumes[name]
            require(record['mode']==mode and record['study']==design and spec['inputs']==record['inputs']and
                    set(v['copies'])==set(methods),'reader same inputs')
            if 'browser' in record:
                check=record['browser']
                require(check['app']==study['apps']['qa/'+('Print'if mode=='print'else'Reader'if mode=='reader'else'Zotero')]
                  and check['inputs']==spec['inputs']and check['output']==record['output']and 0<=check['ready']<=check['rows'],'app copies')
            if mode in ('align','cloner')and record['success']:require(record['child']=='1.26.7','child PDF library')
            volume=name if spec['family']=='synthetic'else'external'
            for tool,obs in v['copies'].items():
                identifier='print_'+tool if mode=='print'else tool
                dest=stages.setdefault(volume,{}).setdefault(identifier,dict(books=Counter(),pdf=Counter(),worker=Counter(),paint=Counter(),
                    kinds=defaultdict(Counter)))
                state=obs['state'];ok=state=='ok'
                require(state in ('ok','failed','empty')and ok==(tool in record['output']),'output present')
                if ok:
                    require(hex64(obs['pdf'])and record['output'][tool]==obs['pdf'],'same PDF reopened')
                    require('readerError'in obs or hex64(obs['imported']),'reader proof')
                else:require(not obs.get('paint'),'missing page control')
                dest['books'].update(n=1,pdfError=int('parse'in obs),readerError=int('readerError'in obs))
                dest['books'][state]+=1
                paint=obs['paint']
                require(all(0<=w<=paint['pages'] for w in paint.values()),'page render')
                dest['paint'].update(paint)
                for unit,sub in [('pdf','pdfSlots'),('worker','readSlots')]:
                    group=obs[sub];c=group['counts'];m=group['byType']
                    n=spec['auto'] if unit=='pdf'or volume!='external'else spec['imported']
                    require(c['n']==n and all(isinstance(k,int)and k>=0 for k in c.values())and
                        0<=c['complete']<=c['fields']<=c['at']<=c['exported']and
                        c['missing']+c['at']==n and c['at']+c['extra']==c['exported']and
                        c['repeat']<=c['extra']and (ok or c['exported']==0),'paired importer counts')
                    if volume!='evidence':require(not c['repeat'],'only repeated pages')
                    for key in (['Name','Note'] if unit=='pdf'else ['Name','Note','Tags','Quote','Key','Color']):
                        require(0<=c.get('same'+key,0)<=c.get('with'+key,0 if n==0 else -1)<=n and c.get('same'+key,0)<=c['at'],'attribute coverage')
                    for axis in ('n','at','complete'):
                        require(sum(g.get(axis,0)for g in m.values())==c[axis],'cross-check types')
                    if state=='failed'or ('parse'if unit=='pdf'else'readerError')in obs:
                        require(not c['exported'],'empty failed tool')
                        dest[unit]['fail']+=n
                    if unit=='worker':
                        for k,l in m.items():dest['kinds'][k].update(l)
                    dest[unit].update(c)
    for stage,tools in stages.items():
        require(len(tools)==nmodes,'controls and app modes')
        for tool,rec in tools.items():
            require(rec['books']['n']==(4 if stage=='external'else 1),'complete strata')
            require(rec['worker']['n']==(14 if stage=='external'else 32 if stage=='evidence'else 96),'reader slots')
            require(rec['pdf']['n']==(17 if stage=='external'else rec['worker']['n']),'native slots')
            rec['kinds']=tidy(rec['kinds'])
    return dict(stages=stages,fixtures=len(corpus),primary=study['primary'],tolerance=study['threshold'])

def guide_sight_check(raw):
    home='guides-cn/'
    fp=lambda k:digest(raw(home+k+'.json'))
    read=lambda k:json.loads(raw(home+k+'.json'))
    path='second-sight/'
    plan,frames,result=(read(path+name)for name in ('plan','screens','decisions'))
    require(fp(path+'plan')==frames['plan']==result['plan']=='e88243f5abc77b52300ad2ab209648e40e3f3c33f2f95634bc4a3306428412b6'
          and fp(path+'screens')==result['screens']and plan['ledger']==fp('public/ledger')and
          plan['blind']==fp('comparison/screen'),'sight pins')
    labels=read('comparison/screen')['labels']
    missing={k for k,v in labels.items()if v['basis']=='unknown'}
    salt=lambda n,s:digest(('cn recheck 47913 / '+n+' / '+s).encode())
    shared=sorted(k for d in sorted({t.split('/')[0]for t in missing})
      for k in sorted([a for a in missing if a.split('/')[0]==d],key=lambda a:salt('sample',a))[:4])
    require(len(missing)==731 and shared==plan['shared']and len(shared)==49 and
            plan['complete']==['pf099','gamma_plain','margin11'],'sight subsets')
    rows=csv.DictReader(io.StringIO(raw(home+'public/positions.csv').decode('utf8')))
    flags=result['flags']
    items=frames['entries']
    seen=set()
    scores={'complete':defaultdict(Counter),'shared':defaultdict(Counter)}
    for row in rows:
        k=row['id'];t=row['method'];x=row['prediction']
        if k not in missing:continue
        for label,chosen in [('complete',t in plan['complete']),('shared',k in shared)]:
            if not chosen:continue
            term='noPlace'
            if x:
                key=k+'/'+x;seen.add(key)
                term=flags[key]
                require(term in ('same','bounds','changed','different','unclear')and
                        (items[key]['image']or term=='unclear'),'readable selection')
            scores[label][t][term]+=1
    require(seen==set(items)==set(flags)and sorted(seen,key=lambda x:salt('review',x))==plan['order']
            and all(items[k]['number']==i+1 for i,k in enumerate(plan['order'])),'unique review panels')
    require(scores==result['scores']and len(scores['shared'])==21 and len(scores['complete'])==3 and
        all(sum(c.values())==(731 if t=='complete'else len(shared))for t,v in scores.items()for c in v.values()),'per-mode coverage')
    return dict(checked=len(flags),sharedN=len(shared),ungraded=len(missing),
        visible=sum(v['image']for v in items.values()),complete=tidy(scores['complete']),shared=tidy(scores['shared']))


def reprint_pairs(raw,name,guard=False):
    read=lambda key:json.loads(raw(name+'/'+key+'/comparison.json'))['rows']
    a=read('plate-follow'if guard else'print-follow');b=read('guard-follow'if guard else'plate-follow')
    require(set(a)==set(b),'same typed and scanned tasks')
    out=defaultdict(Counter)
    for key,v in a.items():
        new=b[key];kind=key.split('-')[1]
        require(v['before']==new['before']and v['inputs']==new['inputs']and v['reference']==new['reference'],'same preceding outcomes')
        for form in ['raw','suggested']:
            x=set(v['after'][form]);y=set(new['after'][form])
            out[kind+'/'+form].update(same=len(x&y),before=len(x),now=len(y),
                 better=int(len(x)<len(y)),worse=int(len(x)>len(y)),gain=len(y-x),loss=len(x-y))
    return tidy(out)

def desk_originals(raw,fresh=False):
    origin='print-holdout/'if fresh else'zotero-study/'
    path='desk-renewed/'if fresh else'desk-fixtures/'
    p,q=[raw(path+t+'.json')for t in ('plan','summary')]
    seal='8a6f8e8beb6a95d5016816a5ec2f68117b1df9a39e963be96f736dbad6241b10'if fresh else'4a5d86595219fdf9f9e073cfe590b8221decfac055600f67105f2137a27fad75'
    old=raw(origin+'inputs.json')
    reg,report,items=json.loads(p),json.loads(q),json.loads(old)['arms']
    app='602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f'
    require(digest(q)==seal and digest(p)==report['plan']and reg['app']==app and digest(old)==reg['signature'],
        'same fixtures, actual Desk downloads')
    require(reg['flags']==[False,True]and reg['sizes']==[1376]and set(items)==set(reg['sheets'])and
        len(items)==(4 if fresh else 9)and len(report['records'])==2*len(items)and
        hex64(reg['reader'])and all(map(hex64,report['sources'].values())),'all fixture conditions')
    stages=defaultdict(lambda:defaultdict(lambda:defaultdict(Counter)))
    missing=[]
    for key,recipe in items.items():
        require(recipe['inputs']==reg['sheets'][key],'fixture digests')
        for flag,how in enumerate(['off','on']):
            r=report['records'][key+'-1376-'+how];stamp=r['proof']
            require([stamp[t]for t in ('plan','id','width','flag','state','storage','total')]==
                [digest(p),key,1376,bool(flag),False,0,recipe['n']]and
                stamp['spread']<=1 and hex64(stamp['digest'])and hex64(r['readHash']),'Desk worksheet')
            if flag and not stamp['enabled']:missing.append(key)
            typ='external'if recipe['family']=='external'else key
            mode='desk_zotero'if flag else'desk_standard'
            for unit in ['pdf','worker']:
                v=r[unit];c=v['counts']
                expect=recipe['auto']if unit=='pdf'or typ!='external'else recipe['imported']
                require(c['n']==expect and c['at']+c['extra']==c['exported']and c['at']+c['missing']==expect
                    and 0<=c['complete']<=c['at']and 0<=c['repeat']<=c['exported']
                    and all(isinstance(a,int)and a>=0 for a in c.values())and
                    all(sum(t.get(field,0)for t in v['byType'].values())==c[field]for field in ('at','complete','n')),
                    'figure or location count')
                stages[typ][mode][unit].update(c,fail=0)
    require(missing==([]if fresh else['z06']),'Zotero-specific fields absent when not applicable')
    return dict(ledger=seal,inputs=digest(old),app=app,notOffered=missing,plan=digest(p),
        stages={k:{m:tidy(u)for m,u in v.items()}for k,v in stages.items()})

def desk_notes(raw):
    folder='desk-notes-v2/'
    p,q=[raw(folder+k+'.json')for k in ('plan','summary')]
    plan,d=json.loads(p),json.loads(q)
    home=json.loads(raw('plate-packets/results.json'))['roster']
    app='602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f'
    require(digest(q)=='ac57343bf882084bab5d35dda8c875a6cba3b15aa3a3cb4e033f3304784c9d23' and plan['app']==app and d['plan']==digest(p),'published Desk downloads')
    require(plan['signature']==digest(json.dumps(home,sort_keys=True,ensure_ascii=True,separators=(',',':')).encode())
        and set(plan['sheets'])=={'log-00','log-01','log-02'}and plan['sizes']==[1376,375]and
        plan['flags']==[False,True]and hex64(plan['reader'])and all(map(hex64,d['sources'].values())),'original inputs')
    notes=defaultdict(lambda:defaultdict(Counter))
    counts=defaultdict(lambda:defaultdict(Counter))
    flags=('off','on')
    require(len(d['records'])==12,'two settings repeated at two widths')
    for k,inputs in plan['sheets'].items():
        require(inputs==home['jobs'][k]['inputs'],'same notebook')
        for t,flag in enumerate(flags):
            mode='desk_'+('zotero'if t else'standard')
            previous=None
            for size in plan['sizes']:
                run=d['records'][k+'-'+str(size)+'-'+flag]
                stamp,o=run['proof'],run['reader']
                require([stamp[b]for b in ('plan','id','width','flag','state','storage','total')]==
                    [d['plan'],k,size,bool(t),False,0,96]and stamp['spread']<=1 and hex64(stamp['digest'])
                    and hex64(o['readHash'])and not o.get('readerFailed'),'actual button and download')
                this=[]
                for unit in ['worker','pdf']:
                    a=o[unit];this.append(a)
                    u=a['counts'];types=a['byType']
                    require(u['n']==96 and u['at']+u['missing']==96 and u['at']+u['extra']==u['exported']
                        and 0<=u['complete']<=u['at']and all(isinstance(v,int)and v>=0 for v in u.values())
                        and all(sum(s.get(t,0)for s in types.values())==u[t]for t in ('n','at','complete')),'notebook totals')
                    if previous is None:
                        notes[mode][unit].update(u,fail=0)
                        if unit=='worker':
                            for kind,b in types.items():counts[mode][kind].update(b)
                if previous is not None:require(this==previous,'same typed counts at the second width')
                previous=this
    return dict(app=app,inputs=plan['signature'],plan=digest(p),ledger=digest(q),sizes=plan['sizes'],
        byType={k:tidy(v)for k,v in counts.items()},notes={k:tidy(v)for k,v in notes.items()})

def chart_packets(raw,post=False,guard=False):
    path='plate-packets/'
    src=raw(path+'results.json');d=json.loads(src)
    dump=lambda v:json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(',',':')).encode()
    dsg,roster,z=d['design'],d['roster'],d['results']
    require(digest(dump(dsg))==roster['design']=='8a8208f46f78c2ede6e6315c0b57291ff2d620ba70e954efae23671cdb0b7500','packet lock')
    fp=digest(dump(roster))
    require(fp=='e0a1dac1c8455d83a5831156da41a8047c271530b806967c7fd2d13c611b4a3e','new chart register')
    methods=['plain','print','plate','align','cloner','unique','maforn','gamma']
    entries=roster['jobs'];plan=dsg['jobs']
    require(set(methods)==set(z)and len(entries)==42 and set(plan)==set(entries),'all registered applications')
    if post:
        records=raw(path+'post.json')
        require(digest(records)=='bb9592977e690d07cf9a191985a0b421f0a41291b5ccf8c0dbf20ae6a0594781','additional controls')
        info=json.loads(records)
        require(info['plan']['roster']==fp and set(info['results'])==set(info['plan']['methods'])=={'pixelcopy','imagefit'},'pixel and image methods')
        extraFp=digest(dump(info['plan']))
        methods+=info['plan']['methods']
        z.update(info['results'])
    if guard:
        redo=json.loads(raw(path+'guard.json'))
        require(redo['plan']['roster']==fp and redo['plan']['app']==json.loads(raw('guard-study.json'))['trial']
             and set(redo['results'])=={'guard'},'frame gate repeat')
        frameFp=digest(dump(redo['plan']))
        methods+=['guard']
        z.update(redo['results'])
    require(len({t['inputs'][0]for t in entries.values()})==len(entries),'fresh source files')
    require(dsg['apps']['plate']==json.loads(raw('plate-study.json'))['trial'],'reprint app')
    require(dsg['apps']['print']==json.loads(raw('print-study.json'))['trial'],'typeset app')
    positive='clean cover added reencode'.split()
    scenes=positive+' mixed double aside variant alternate unrelated blank cut overlay'.split()
    groups=defaultdict(lambda:defaultdict(Counter));variants=defaultdict(lambda:defaultdict(Counter))
    notes=defaultdict(lambda:defaultdict(Counter));statuses=defaultdict(Counter)
    perKind=defaultdict(lambda:defaultdict(Counter));comparison=defaultdict(Counter)
    seen=Counter()
    for k,v in entries.items():
        phase=plan[k]['scene'];mat=plan[k]['material'];notesCase=mat=='notes'
        require(v['n']==(96 if notesCase else 24),'mark count per trial')
        seen[phase]+=1
        if notesCase:
            require(hex64(v['reader'])and phase=='inset','notebook inputs')
        else:
            require(phase in scenes and mat in ('gray','rgb','lossless'),'chart type')
            require(4*sum(row[5]for row in v['slots'])==(24 if phase in positive else 8 if phase=='mixed'else 0),'chart target flags')
            require(all(len(t)==6 and 0<=t[0]<6 and t[1]>0 and 0<t[2]<=2 and t[3]>=0 and t[4]>=0 for t in v['slots']),'placements')
    require(seen=={k:3 for k in scenes+['inset']},'three fresh packs per scene')
    for method,records in z.items():
        require(set(records)==set(plan),'new task completeness')
        for k,r in records.items():
            phase=plan[k]['scene'];mat=plan[k]['material'];note=mat=='notes'
            attempt=r['run'];ok=attempt['ok']
            require(attempt['method']==method and attempt['inputs']==entries[k]['inputs']
                and attempt['roster']==fp and attempt['seconds']>=0,'execution binding')
            require(all(map(hex64,attempt['output'].values())),'output fingerprints')
            if method in ['align','cloner']and ok:
                require(attempt['child']=='1.26.7'and attempt['exit']==0,'verified dependency for a child')
            if method in ['pixelcopy','imagefit']:require(attempt['post']==extraFp,'control code')
            if method=='guard':require(attempt['plan']==frameFp,'repeat code')
            if method in ['print','plate','plain','guard']and ok:require(hex64(attempt['hash']),'case application record')
            copies=('standard','zotero')if note and method in ('print','plate','guard')else('raw',)
            require(set(r)==set(copies)|{'run'},'application modes')
            for copy in copies:
                a=r[copy];state=a['status']
                label=method if copy=='raw'else method+'_'+copy
                fail=state in ('failed','read-failed')
                require(state in ('ok','empty','failed','read-failed')and
                    (state=='failed')==bool(not ok)and
                    (not ok or((state=='empty')==(copy not in attempt['output']))),'status and presence')
                statuses[label][state]+=1
                if note:
                    for unit in ('worker','pdf'):
                        u=a[unit]['counts'];start=a[unit]['byType']
                        require(u['n']==96 and u['exported']==u['at']+u['extra']and
                            u['missing']+u['at']==96 and 0<=u['complete']<=u['at']and
                            not (state!='ok' and u['exported']),'official re-import')
                        for field in ['n','at','complete']:
                            require(sum(p.get(field,0)for p in start.values())==u[field],'re-import totals')
                        if unit=='worker'and state=='ok'and not a.get('readerFailed'):require(hex64(a['readHash']),'imported list')
                        roll=notes[label][unit];roll.update(u)
                        roll['fail']+=96*int(fail or unit=='worker'and bool(a.get('readerFailed')))
                    continue
                c=a['counts'];slots=a['slots'];kinds=a['kinds']
                count=24 if phase in positive else 8 if phase=='mixed'else 0
                require(c['n']==24 and len(slots)==c['target']==count and
                    c['at']+c['extra']==c['exported']and c['missing']+c['at']==count and
                    c['otherPage']<=c['exported']and
                    all(isinstance(x,int)and x>=0 for x in c.values()),'chart counts')
                require(not (state!='ok' and c['exported']),'unwritten chart')
                require(all(m.get('kind')in ('Line','Square','FreeText','Ink')and 0<=m['complete']<=m['at']<=1
                     and m['near']in (0,1)for m in slots),'chart kind bins')
                require(set(kinds)=={m['kind']for m in slots},'kinds represented')
                for field in ('complete','at','near'):
                    require(sum(row[field]for row in slots)==c[field],'re-read chart marks')
                    for t,h in kinds.items():
                        require(h['target']==count//4 and sum(x[field]for x in slots if x['kind']==t)==h.get(field,0),'paired dimensions')
                sub={'failure':int(fail),'tasks':1,'fail':int(fail)*count,'empty':int(state=='empty')}
                groups[phase][method].update(c);groups[phase][method].update(sub)
                if phase=='clean':
                    variants[mat][method].update(c);variants[mat][method].update(sub)
                    for kind,m in kinds.items():perKind[kind][method].update(m)
                if method=='plate':
                    for rival in ('print','plain','gamma','cloner','align','unique','maforn'):
                        other=z[rival][k]['raw']['slots']
                        require(len(slots)==len(other)and all(u['kind']==v['kind']for u,v in zip(slots,other)),'same moving controls')
                        for old,new in zip(other,slots):
                            l=old['complete'];n=new['complete']
                            comparison[phase+'/'+rival].update(n=1,gain=int(n>l),loss=int(n<l),both=int(n and l))
    pack=lambda x:{k:tidy(v)for k,v in x.items()}
    return dict(roster=fp,packets=42,methods=methods,status=tidy(statuses),comparison=tidy(comparison),
        groups=pack(groups),byFormat=pack(variants),byType=pack(perKind),notes=pack(notes))

def world_public(raw,later=False,future=False):
    root='world-follow/'if future else'world-supplement/'if later else'world-reprints/'
    read=lambda n:json.loads(raw(root+n+'.json'))
    fp=lambda n:digest(raw(root+n+'.json'))
    choice=read('selection')
    changes=read('versions');received=read('received')
    if future:
        require(fp('selection')==received['cohort']==changes['cohort']=='1cd96a43cb5cf909c8e3f6f66579ef43b391ccf4765292245bf8bf028fbc110a','follow-up selection')
        require(fp('versions')==received['versions']=='1f08ac3b9b3fc69427bdc7d26c577d6dd5bb22e79a77499ec5c145b119758495','reprint histories')
        prior=json.loads(raw('world-reprints/selection.json'))
        require(choice['previous']==digest(raw('world-reprints/selection.json'))and choice['parts']==prior['parts'],'original public items')
        require(len(choice['jobs'])==37 and set(choice['jobs'])==set(changes['items'])and
          sum(v['n']for v in choice['jobs'].values())==107 and
          all(k.startswith('hr')and v['v']>=1 and v['distinct']>=2 for k,v in choice['jobs'].items()),'all further versioned links')
        earlier={x['paper']for x in prior['jobs'].values()}
        fresh={x['paper']for x in choice['jobs'].values()}
        require(len(fresh)==37 and not earlier&fresh,'no paper carried over')
        require(choice['apps']['dist/Letters']=='e9a32658cae2c9d3f003a787e86f918298786c2eafc8df4f1de1762af46ce9c1'and choice['apps']['qa/Letters']=='50b720eb6c3f7aef528d48f7ce8f2168147e91ca7bfc86ff024c9f31b8bf1e5e','initial typesetting trial')
        eligible={k:x for k,x in changes['items'].items()if x['status']=='eligible'}
        require(set(eligible)==set(received['entries'])and len(eligible)==16,'fresh papers')
    else:
        require(fp('selection')==received['cohort']==changes['cohort']=='aae12a5161c1d091e0e86a20c0a832ee9a567c75fef31912a7773aa4b042dc51','public anchor selection')
        require(fp('versions')==received['versions']=='7861fc299d4038ceb128894ab191bd69dbded2bc96d4480e1c26d2b034a4151c'
            and fp('received')=='777ca921dfdb39159caba1e040faff786b68b3a9fff072e9b093b394464b93b7','publisher history')
        require(len(choice['jobs'])==48 and set(choice['jobs'])==set(changes['items']),'public selection denominator')
        eligible={k:x for k,x in changes['items'].items()if x['status']=='eligible'}
        require(set(eligible)==set(received['entries'])and len(eligible)==20,'dated public pairs')
    flow=defaultdict(Counter)
    for k,t in changes['items'].items():
        side='explicit'if k[:2]in ('he','hr')else'dated'
        flow[side][t['status']]+=1
        if k in eligible:
            flow[side]['found']+=t['n']
            sequence=received['entries'][k]
            require(0<t['start']<t['final']==len(t['history']) and 1<=len(sequence)<=2,'later available version')
            for f in sequence:
                if f['status']!='ok':flow[side][f['status']]+=1
    combined=read('combined');refs=combined['books'];schedule=read('registration')
    require(fp('reference')==combined['plan']and fp('received')==read('reference')['source']and
        fp('combined')==schedule['prep']and fp('selector/before')==schedule['selectorsLock']and fp('selection')==schedule['registration'],'selection chain')
    if future:
        require(set(eligible)==set(refs) and fp('registration')=='d99547e50e718b3616ca01a61a165e4f5867587bbdaeac4501dfc4035b4f6550'and schedule['apps']['pfletters']==choice['apps']['qa/Letters'],'further trial')
    elif later:
        rev=read('validated')
        old=json.loads(raw('world-reprints/combined.json'))
        require(fp('validated')==combined['verified']and digest(raw('world-reprints/combined.json'))==read('reference')['parent'],'extended inputs')
        require(set(rev)=={k for k,v in old['books'].items()if v['status']!='download'}and
            set(refs)=={k for k,v in old['books'].items()if v['status']=='preparation'}and len(refs)==7,'supplement only')
        for k,trial in rev.items():
            first=old['books'][k]
            if k in refs:require(any(trial['nul'])and first==dict(status='preparation',reason='AssertionError',at=69),'NUL')
            else:require(trial==dict(same=first['n'],truth=first['truth']),'unchanged input controls')
        require(fp('registration')=='2b4aee5fea588617cef8b59c0d99455a42b1782da700a4b4617c93437ccbf54b','additional anchors')
    else:
        require(set(eligible)==set(refs)and fp('combined')=='bf9dc58941b06a24a21096eeeb06ca7146a23ae3f8df4562c4c2bbc691ff8795'
            and fp('registration')=='adb733e1b9bd793cf2908d2720dbb4213697e05cc31f562078a919181011c583','locked anchors')
    for k,t in refs.items():
        side='explicit'if k[:2]in ('he','hr')else'dated';row=flow[side]
        require((t['status']=='download')==any(z['status']!='ok'for z in received['entries'][k]),'download losses')
        row[t['status']]+=1
        if t['status']not in ('ok','empty'):continue
        require(t['selectors']==eligible[k]['n']==t.get('n',0)+total(t['skip'])and total(t['recovered'])==t.get('n',0),'source recovery')
        row.update(t['skip']);row['attempted']+=t['selectors'];row['excluded']+=total(t['skip'])
        row['old']+=t['source'];row['new']+=t['target']
    require(schedule['cloner']=='1.26.7'and schedule['series']==(3 if future else 2) and schedule['apps']['pfguard']=='5b618b7a44c789b1d8271acffc0abe9d2c8402f24ad797395299c2c92aab7915','tested images')
    methods=['pf099','gamma','margin','zotero','margin11','unique','cloner','align','maforn','pdfanno','pfletters'if future else'pfplate','pfguard']
    require(schedule['methods']==methods and schedule['selectors']==['hypothesis','quote'],'all planned engines')
    require({k:y.get('lock')for k,y in refs.items()if y['status']=='ok'}==schedule['books'],'shared public selection sets')
    active=set(schedule['books'])
    sizes=Counter()
    for k in active:
        r=refs[k]
        require(hex64(r['truth'])and len(r['input'])==2 and all(hex64(v)for v in r['input'])and total(r['kind'])==r['n'],'reference counts')
        sizes.update(r['kind'])
    levels={'pf099':['pf099','pf099_top','pf099_all'],'gamma':['gamma','gamma_plain','gamma_all'],
            'maforn':['maforn','maforn_plain'],'pdfanno':['pdfanno','pdfanno_plain'],'selector':['hypothesis','quote']}
    for t in ('pfletters'if future else'pfplate','pfguard'):levels[t]=[t,t+'_top',t+'_all']
    for t in ('margin','zotero','margin11'):levels[t]=[t,t+'_top']
    for t in ('cloner','align','unique'):levels[t]=[t]
    owners={key:group for group,values in levels.items()for key in values}
    proposals=defaultdict(dict);truth={};allitems=defaultdict(dict);counter=defaultdict(Counter);bybook=defaultdict(Counter)
    stamps=read('public/ledger');table=raw(root+'public/positions.csv')
    require(stamps['study']==fp('registration')and stamps['data']==digest(table)and hex64(stamps['reader']),'positions hash')
    require(set(stamps['checks'])=={k+'/'+t for k in active for t in levels},'attempts per method')
    failures=Counter();issues=Counter()
    for case,c in stamps['checks'].items():
        require(hex64(c['source'])and hex64(c['score']),'reopen provenance')
        k,t=case.split('/')
        if not c['ok']:failures[t]+=1
        issues[t]+=total(c['issues'])
    records=csv.DictReader(io.StringIO(table.decode('utf8')))
    require(records.fieldnames=='id method arm kind changed_page truth prediction result overlap90 body source'.split(),'public selection location fields')
    buckets=defaultdict(lambda:defaultdict(Counter))
    namecheck=re.compile(r'p-?[0-9]+-[a-f0-9]{16}')
    arms=Counter();pairKinds=defaultdict(Counter);byArm=defaultdict(Counter)
    for d in records:
        key,arm,kind,t=d['id'],d['arm'],d['kind'],d['method']
        k,code=key.split('/')
        mark=int(code.split('-')[1])
        require(t in owners and k in active and code=='case-%04d'%mark and 1<=mark<=refs[k]['n']and key not in allitems[t],'one public selection mark per mode')
        want,pred,label=d['truth'],d['prediction'],d['result']
        require(arm=={'he':'explicit','hi':'dated','hr':'explicit'}[k[:2]],'URL stratum')
        require(kind in ('printed','joined','unknown')and
            truth.setdefault(key,(want,arm,kind,d['changed_page']))==(want,arm,kind,d['changed_page']),'same expected glyphs')
        known=kind!='unknown'
        require(bool(want)==known and (not want or namecheck.fullmatch(want))and (pred in ('','multiple')or namecheck.fullmatch(pred)),'position ids')
        require(d['changed_page']in (('0','1')if known else ('',))and d['overlap90']in (('0','1')if known else ('',))
                and d['body']in ('','0','1')and d['source']in ('','0','1'),'public selection markers')
        eq=known and pred==want
        require((label=='exact')==eq and not(eq and d['overlap90']!='1'),'same glyphs after reopen')
        require(label in ('exact','defer','failed','blocked','duplicate','page','invalid','disjoint','extra','partial','shift','blank','placed_unknown','no_geometry'),'public selection status '+label)
        require(bool(pred)==(label not in ('defer','failed','blocked','no_geometry'))and(label!='placed_unknown'or not known),'candidate presence')
        succeeded=stamps['checks'][k+'/'+owners[t]]['ok']
        if owners[t]!='selector':require((label not in ('failed','blocked'))==succeeded,'missing cases retained')
        proposals[t][key]=pred
        allitems[t][key]=(int(eq),int(bool(pred)),label,int(d['body']=='1'))
        if t=='pf099':
            pairKinds[k][kind]+=1;arms[arm]+=1;byArm[arm][kind]+=1
        groups=[arm+'-'+kind]
        if known:
            groups.extend([arm,arm+'-'+('moved'if d['changed_page']=='1'else'stationary'),'pair-'+k])
            bybook[t][k]+=int(eq)
        if label not in ('exact','defer'):counter[t][label]+=1
        for group in groups:
            buckets[group][t].update(n=1,placed=int(bool(pred)),exact=int(eq),wrong=int(bool(pred)and known and not eq),
              near=int(d['overlap90']=='1'),note=int(eq and d['body']=='1'),unknown=int(not known and bool(pred)),
              defer=int(label=='defer'),failed=int(label in ('failed','blocked')),invisible=int(label=='no_geometry'),
              source=int(d['source']=='1'))
    require(all(pairKinds[k]==refs[k]['kind']for k in active),'all reference categories')
    require(set(owners)==set(allitems)and all(set(v)==set(truth)for v in allitems.values()),'every selection measured in each configuration')
    require(len(truth)==total(sizes) and stamps['rows']==len(owners)*len(truth),'complete rows')

    # Keep per-paper comparisons as well as mark-weighted results.
    by_pair=defaultdict(Counter)
    for k in active:
        tests=buckets.get('pair-'+k)
        if not tests:continue
        a=tests['pfletters'if future else'pfguard']
        for t,s in tests.items():
            result=by_pair[('explicit/'if k[:2]in ('he','hr')else'dated/')+t]
            result.update(win=int(a['exact']>s['exact']),lose=int(a['exact']<s['exact']),tie=int(a['exact']==s['exact']))
    for bucket,methods in buckets.items():
        for tag,r in methods.items():
            require(r['placed']==r['exact']+r['wrong']+r['unknown']and
              r['n']==r['placed']+r['defer']+r['failed']+r['invisible'],'retain errors and blanks')
    return dict(files=len(active),selection=fp('selection'),registration=fp('registration'),records=len(truth),arms=dict(arms),
       breakdown=tidy(byArm),coverage=tidy(flow),positions=stamps['rows'],comparisons=tidy(by_pair),
       locations={k:tidy(v)for k,v in buckets.items()},issues=dict(issues),failures=dict(failures),kinds=dict(sizes),
       indexed=choice['total'],received=choice['accessed'],input=choice['groups'],articles=choice['papers'],editions=choice['editions'],
       outcomes=tidy(counter),perFile=tidy(pairKinds),pdfNumbers=len(stamps['checks']))

def world_sight(raw,later,acc,future=False):
    root='world-follow/'if future else'world-supplement/'if later else'world-reprints/'
    def get(name):return raw(root+'sight/'+name+'.json')
    plan,im,labels=[json.loads(get(n))for n in ['plan','screens','decisions']]
    require(plan['ledger']==digest(raw(root+'public/ledger.json'))and im['plan']==labels['plan']==digest(get('plan'))and
       labels['screens']==digest(get('screens')),'unscored panels')
    rows=[r for r in csv.DictReader(io.StringIO(raw(root+'public/positions.csv').decode('utf-8')))if r['kind']=='unknown']
    slots={a['id']+'/'+a['prediction']for a in rows if a['prediction']}
    require(plan['shared']==sorted({a['id']for a in rows})and plan['modes']==sorted({a['method']for a in rows}),'unresolved rows')
    require(plan['order']==sorted(slots,key=lambda t:digest(('open-recheck-854/'+t).encode()))
       and slots==set(labels['flags'])==set(im['entries']),'paired candidates')
    for i,k in enumerate(plan['order'],1):
        what=labels['flags'][k]
        require(what in ['same','bounds','changed','different','unclear']and
           i==im['entries'][k]['number']and (im['entries'][k]['image']or what=='unclear'),'panel decision')
    multi=json.loads(get('cross'));characters=json.loads(get('characters'))
    require(multi['plan']==labels['plan']and hex64(multi['adapter'])and hex64(characters['script'])and
       characters['ledger']==plan['ledger']and characters['labels']==digest(get('decisions'))and slots==set(characters['codes']),'supplemental characters')
    require({k for k,t in characters['codes'].items()if t=='spans'}==set(multi['unavailable']),'cross-page marker')
    recheck=defaultdict(Counter)
    sums=defaultdict(lambda:defaultdict(Counter))
    for a in rows:
        k=a['id']+'/'+a['prediction']
        flag=labels['flags'][k]if a['prediction']else('none'if a['result']=='defer'else'absent')
        sums[a['arm']][a['method']][flag]+=1
        if a['prediction']:
            text=characters['codes'][k]
            require(text in ('spans','multiple','blank','literal','spacing','nfc','unequal'),'character check')
            rec=recheck[a['method']]
            rec.update(n=1,same=int(text=='literal'),simple=int(text in ('literal','spacing','nfc')),
               uncertain=int(text in ('spans','blank','multiple')),mismatch=int(text=='unequal'))
            rec[flag+'/'+text]+=1
    require(sums==labels['scores']and len(plan['shared'])==acc['kinds']['unknown'],'count every inspection')
    for side,v in sums.items():
        for t,r in v.items():
            s=acc['locations'][side+'-unknown'][t]
            require(total(r)==s['n']and total(r)-r['none']-r['absent']==s['unknown'],'inspected all locations')
    return dict(anchors=len(plan['shared']),panels=len(slots),visible=sum(x['image']for x in im['entries'].values()),
        variants=len(plan['modes']),text=tidy(recheck),cross=len(multi['unavailable']),scores={k:tidy(v)for k,v in sums.items()})

def proof_repeat(raw,onfile):
    # Never mutate the 27 configurations in the registered trial.
    # Reopen the reader comparison separately, paired to exact public
    # positions. Decisions on unresolved cases only transfer when the
    # *same proposal* was inspected, not just a similar-looking string.
    root='proof-external/'
    data=raw(root+'roster.json');reg=json.loads(data)
    checks=json.loads(raw(root+'verified.json'))
    require(digest(data)==checks['plan']=='f9fe85fb71a47c8cb3e5bf5998b05ac7f3753e394fe29d4276cb0e3facfc6752'and reg['registrations']=={'world-follow':onfile['registration']},'correction verification plan')
    require(reg['app']=='44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8'and
      reg['public']=='19902ef5514ac29625e080aa474df152d08d10271e561e008a0d9be6c4f2375e','release checks')
    index=json.loads(raw('world-follow/registration.json'))['books']
    require(index=={k:o['signature']for k,o in reg['entries'].items()}and set(checks['table'])==set(index),'same articles')
    prior={}
    for row in csv.DictReader(io.StringIO(raw('world-follow/public/positions.csv').decode('utf-8'))):
        if row['method'].startswith('pfletters'):prior[row['id'],row['method'][9:]]=row
    sight=onfile.get('sight')
    decisions=json.loads(raw('world-follow/sight/decisions.json'))['flags']if sight else{}
    observed=set();stats=defaultdict(lambda:defaultdict(Counter))
    changed=defaultdict(Counter);flags=defaultdict(Counter);problems=Counter()
    for k,c in checks['table'].items():
        item=reg['entries'][k]
        require(item['dataset']==item['group']=='world-follow'and c['plan']==checks['plan']and
          hex64(c['session'])and hex64(item['prior'])and len(c['rows'])==3*item['n'],'every paired job')
        state=c['results']['pfproof']
        require(state['state']in ('ok','failed')and c['status']==(state['state']=='ok'),'Proof status')
        if state['issues']:problems.update(state['issues'])
        for i,mode,want,kind,lit,old,new in c['rows']:
            key=(k+'/'+i,mode)
            require(key in prior and key not in observed and mode in ('','_top','_all'),'paired action')
            observed.add(key)
            u=prior[key]
            # Match acl_measure.py's adapter. Its internal 'unsafe'
            # means "placed without ground truth", not a known error.
            def public_result(value):
                if kind=='unknown'and value[1]=='unsafe':
                    require(bool(value[0])and want=='abstain','unscored observation')
                    return 'placed_unknown'
                return value[1]
            require([want,kind,old[0],public_result(old)]==[u['truth']or'abstain',u['kind'],u['prediction'],u['result']],'compare observed prior')
            require((public_result(new)=='placed_unknown')==(kind=='unknown'and bool(new[0])),'keep unknown placements separate')
            known=kind!='unknown'
            method='pfproof'+mode
            place,res,body=new
            eq=bool(known and place==want)
            failed=res=='failed';defer=res=='defer'
            require(known==(want!='abstain')and failed==(not c['status'])and eq==(res=='exact')and body in (0,1)
               and bool(place)==(not defer and not failed)and(place in ('','multiple')or re.fullmatch(r'p-?[0-9]+-[a-f0-9]{16}',place)),'valid new observation')
            for group in (['explicit','pair-'+k,'explicit-'+kind,'explicit-'+('moved'if u['changed_page']=='1'else'stationary')]if known else['explicit-unknown']):
                stats[group][method].update(n=1,exact=int(eq),placed=int(bool(place)),wrong=int(known and bool(place)and not eq),
                  unknown=int(not known and bool(place)),defer=int(defer),failed=int(failed),invisible=0,note=int(eq and body))
            changed[method].update(different=int(place!=old[0]),note=int(body!=old[2]),gain=int(eq and old[1]!='exact'),
              loss=int(not eq and old[1]=='exact'),unscored=int(not known and old[0]!=place))
            if not known:
                verdict=decisions.get(key[0]+'/'+place,'untested')if place else('absent'if failed else'none')
                flags[method][verdict]+=1
    require(len(prior)==3*onfile['records']and observed==set(prior),'every action reviewed')
    require(all(a['n']==onfile['locations'][t]['pfletters']['n']and a['n']==a['placed']+a['defer']+a['failed']
      for t,q in stats.items()for a in q.values()),'same denominators')
    return dict(app=reg['public'],plan=checks['plan'],failures=dict(problems),locations={k:tidy(v)for k,v in stats.items()},
        changed=tidy(changed),flags=tidy(flags))

def guard_text_check(raw,name='guard'):
    series={'guard':(125,'67fdd7421792ededb027bde8e867e4c84654fc1e4abc127a0afce2fde6faba63'),
       'letters':(143,'b20941a2b9583b511db16ff94fd6334ba2dba310de8ce9c75f974111ea4cf710'),
       'proof':(147,'bb31f629ccb2736270745b4febed1ed368fd82290b9d55b41dddb4b0886273c2')}
    length,lock=series[name];target='pf'+name
    f=raw(name+'-text/roster.json');d=json.loads(f)
    answers=json.loads(raw(name+'-text/verified.json'));table=answers['table']
    require(digest(f)==answers['plan']==lock and
            set(d['entries'])==set(table)and len(table)==length,'Guard test roster')
    check={'bind40':941,'proceedings':1875,'guides-cn':2175,'remit':144,'reviews':802,'reviewneg':802}
    if name!='guard':check.update({'world-reprints':176,'world-supplement':106})
    if name=='proof':check['letters-controls']=240
    cases=Counter();units=Counter();stats=defaultdict(Counter);flaws=defaultdict(Counter)
    for labelKey,record in table.items():
        task=d['entries'][labelKey];n=task['n'];label=task['group']
        require(hex64(record['session'])and record['plan']==answers['plan']and len(record['rows'])==3*n,'Guard text output')
        cases[label]+=1;units[label]+=n
        for m in ['pf099',target]:
            state=record['results'][m]
            require(state['state']in ['ok','failed']and(m!=target or bool(record['status'])==(state['state']=='ok')),'export receipt')
            if state['issues']:flaws[label].update(state['issues'])
        checks=defaultdict(dict)
        for idx,branch,want,kind,lit,u,v in record['rows']:
            require(branch in ('','_top','_all')and idx not in checks[branch],'one row per action')
            checks[branch][idx]=[want,kind,lit]
            known=want!='abstain'
            def summarize(e,t):
                place,res,note=e
                eq=place==want and known
                failed=res=='failed'
                valid=r'p-?[0-9]+-[a-f0-9]{16}'
                require((bool(re.fullmatch(valid,want))if known else True)and
                    (place in ('','multiple')or re.fullmatch(valid,place))and
                    eq==(res=='exact')and failed==(record['results'][t]['state']=='failed')and
                    bool(place)==(res not in ('defer','failed'))and note in (0,1),'decoded position')
                return int(eq),int(bool(place)),int(bool(place)and known and not eq),int(failed)
            a,b,c,h=summarize(u,'pf099')
            e,l,p,j=summarize(v,target)
            for part in ['all','known'if known else'unknown']:
                r=stats[label+'/'+(branch[1:]or'auto')+'/'+part]
                r.update(n=1,first=a,now=e,prior=b,placed=l,oldErrors=c,errors=p,oldFailed=h,failed=j,gain=int(a<e),
                       loss=int(e<a),changed=int(u[0]!=v[0]),note=int(u[2]!=v[2]),different=int(u!=v))
        require(checks['']==checks['_top']==checks['_all']and len(checks[''])==n,'all decisions')
    require(dict(units)==check and sum(units.values())==sum(check.values()),'complete previous inputs')
    return dict(papers=dict(cases),marks=dict(units),stats=tidy(stats),issues=tidy(flaws),app=d['public'])

def compare_printing(raw,with_proof=False):
    # Replay the same old inputs. Compare original glyph IDs, not the
    # number of points or pages. Do not promote the old predictions to gold.
    sets=['guard','letters']+(['proof']if with_proof else[])
    register=lambda n:json.loads(raw(n+'-text/roster.json'))['entries']
    tables=lambda n:json.loads(raw(n+'-text/verified.json'))['table']
    roster={n:register(n)for n in sets}
    records={n:tables(n)for n in sets}
    previous={}
    for key in ('world-reprints','world-supplement','letters-controls'):
        if key=='letters-controls'and not with_proof:continue
        for row in csv.DictReader(io.StringIO(raw(key+'/public/positions.csv').decode('utf-8'))):
            m=row['method']
            if not m.startswith(('pfguard','pfletters','pf099','gamma'))and m not in ('hypothesis','zotero','margin'):continue
            book,ix=row['id'].split('/')
            goal=row['truth']or'abstain'
            previous[book,ix,m]=(row['arm'],goal,row['prediction'],row['result'])
    # Retain stratum, action, truth, selected ID and whether semantics are known.
    stats=defaultdict(lambda:defaultdict(Counter))
    def observe(arms,branch,goal,ref,results):
        for arm in arms:
            for m,(gold,pred,label)in results.items():
                require(gold==goal,'different target')
                known=gold!='abstain'
                correct=known and goal==pred
                old=known and ref==goal
                category='known'if known else'unknown'
                for group in [arm+'/'+branch+'/'+category,arm+'/'+branch+'/total']:
                    stats[group][m].update(n=1,exact=int(correct),wrong=int(known and pred not in ('',goal)),placed=int(bool(pred)),
                      defer=int(label=='defer'),fail=int(label in ('failed','blocked')),noGeom=int(label=='no_geometry'),
                      different=int(ref!=pred),gain=int(correct and not old),loss=int(old and not correct))
    for book,item in roster[sets[-1]].items():
        group=item['group']
        people=[s for s in sets if book in roster[s]]
        out={}
        for s in people:
            require(roster[s][book]==item,'identical registered pair for all repeats')
            sheet=records[s][book]
            for ix,mode,goal,kind,lit,old,new in sheet['rows']:
                triple=(ix,mode,goal)
                d=out.setdefault(triple,{})
                source=(goal,old[0],old[1])
                require(d.setdefault('pf099',source)==source,'baseline drift')
                d['pf'+s]=(goal,new[0],new[1])
        require(len(out)==3*item['n'],'complete triage')
        for (ix,mode,goal),d in out.items():
            part=mode[1:]or'auto'
            arms=[group]
            if group in ('world-reprints','world-supplement','letters-controls'):
                arm,known,pred,label=previous[book,ix,'pf099'+mode]
                require(known==goal and pred==d['pf099'][1],'same input on public trials')
                arms.append(group+'-'+arm)
                for m in ['pfguard']+(['pfletters']if group=='letters-controls'else[]):
                    a,g,p,l=previous[book,ix,m+mode]
                    require(a==arm,'same source arm')
                    d[m]=(g,p,l)
                if not mode:
                    for m in ['gamma_plain','gamma','hypothesis','zotero','margin']:
                        a,g,p,l=previous[book,ix,m]
                        d[m]=(g,p,l)
                elif mode=='_all':d['gamma_all']=previous[book,ix,'gamma_all'][1:]
            else:arms.append('regression')
            observe(arms,part,goal,d['pfguard'][1],d)
    return {k:tidy(q)for k,q in stats.items()}

def type_controls(raw,corrected=False):
    folder='letters-controls/'
    read=lambda name:json.loads(raw(folder+name+'.json'))
    fp=lambda name:digest(raw(folder+name+'.json'))
    reg=read('registration');cases=read('combined')
    plan=read('reference')
    require(fp('registration')=='2644fc0231cb5b7d9af524257905ce0c3aace3a982bf184a72845f4a04a9c978'and
            reg['prep']==fp('combined')=='358ba4c1f3fe274aa49151c1bbf159d9da1f44b84b3bab3717e3a6ccdf8883aa'and
            cases['plan']==fp('reference')==reg['registration']and reg['series']==4 and reg['selectorsLock']==fp('selector/before'),'type roster')
    modes=plan['modes']
    require(modes==['literal','title','phrase','both','number','audience','second','unit','caps','negative','removed','twins']
          and plan['targets']==[20]*12 and hex64(plan['font']),'preregistered typography controls')
    books=cases['books']
    require(len(books)==4 and {k:b['lock']for k,b in books.items()}==reg['books'],'both producers and directions')
    require({e['task']for e in books.values()}=={'fitz_f','fitz_r','reportlab_f','reportlab_r'}and
            all(e['kind']=={'printed':50,'unknown':10}and e['n']==60 for e in books.values()),'all control types')
    registered=read('public/ledger');data=raw(folder+'public/positions.csv')
    require(registered['study']==fp('registration')and registered['data']==digest(data),'print controls data')
    levels={k:[k]for k in reg['methods']}
    for k in ('pf099','pfletters','pfguard'):levels[k].extend([k+'_all',k+'_top'])
    for k in ('margin','zotero','margin11'):levels[k].append(k+'_top')
    for k in ('maforn','pdfanno'):levels[k].append(k+'_plain')
    levels['gamma']+=['gamma_plain','gamma_all']
    levels['selector']=reg['selectors']
    owners={k:g for g,m in levels.items()for k in m}
    require(len(owners)==27 and len(levels)==13 and set(registered['checks'])=={k+'/'+m for k in books for m in levels},'all synthetic attempts')
    counts=defaultdict(lambda:defaultdict(Counter));seen=defaultdict(set)
    truths={};problems=Counter();checks=registered['checks'];bycode={}
    for job,r in checks.items():
        require(hex64(r['score'])and hex64(r['source']),'reopen proof')
        problems[job.split('/')[1]]+=total(r['issues'])
    def add(key,t,arm,n,want,pred,res):
        i=int(n.split('-')[1])
        require(key in books and n=='case-%04d'%i and 1<=i<=60 and (key,n)not in seen[t],'control slot')
        q=(i-1)%12
        require(arm==modes[q]and bool(want)==(q<10)and truths.setdefault((key,n),want)==want,'same expected placement')
        ok=bool(want and pred==want)
        require(ok==(res=='exact')and bool(pred)==(res not in ('defer','blocked','failed','no_geometry')),'typesetting result')
        seen[t].add((key,n))
        checked=['all',arm,'font-'+str((i-1)//12),'doc-'+books[key]['task'],'clear'if q<4 else'change'if q<10 else'none']
        for group in checked:
            counts[group][t].update(n=1,exact=int(ok),wrong=int(bool(want and pred and not ok)),placed=int(bool(pred)),
              defer=int(res=='defer'),failed=int(res in ('failed','blocked')),noGeom=int(res=='no_geometry'))
    for row in csv.DictReader(io.StringIO(data.decode('utf-8'))):
        key,n=row['id'].split('/')
        m=row['method']
        require(m in owners and (row['kind']=='unknown')==bool(not row['truth']),'control label')
        if owners[m]!='selector':
            require(bool(checks[key+'/'+owners[m]]['ok'])==(row['result']not in ('failed','blocked')),'control failures')
        add(key,m,row['arm'],n,row['truth'],row['prediction'],row['result'])
        if m=='pf099':bycode[key,n]=[row['prediction'],row['result']]
    require(set(seen)==set(owners)and registered['rows']==6480 and len(truths)==240,'every control')
    if corrected:
        table=json.loads(raw('proof-text/verified.json'))['table']
        for key in books:
            for n,m,want,kind,lit,earlier,now in table[key]['rows']:
                code=modes[(int(n[-4:])-1)%12]
                if not m:require(bycode[key,n][0]==earlier[0],'repeat control baseline')
                add(key,'pfproof'+m,code,n,''if want=='abstain'else want,now[0],now[1])
    require(all(group==truths.keys()for group in seen.values()),'all synthetic positions reproduced')
    return dict(registration=fp('registration'),modes=modes,checks=len(checks),font=plan['font'],producers=plan['writers'],
      results={k:tidy(d)for k,d in counts.items()},problems=dict(problems),corrected=corrected)

def volume_report(raw,extra=False,later=False):
    root='follow/'if later else'checked/'if extra else'annual/'
    read=lambda n:json.loads(raw(root+n+'.json'))
    fp=lambda n:digest(raw(root+n+'.json'))
    choice=read('selection');source=read('reference');combined=read('combined')
    plan=read('registration')
    prefix='ec'if extra else'cc'
    volume=['7-vol1','16-vol1','21-vol1','38-vol1','40-vol1','47-vol1']if extra else['36-vol1','14-vol2','37-vol1','49-vol1']
    if later:
        prefix='fc'
        volume=['17-vol1','19-vol1','23-vol1','26-vol1','33-vol1','43-vol1']
        entry=read('entry')
        require(fp('entry')==choice['entry']=='4ab32a0456f57b31ae73dd95e050e15fedb74f8ff864b98c306a35efc496aff1'
                and entry['books']==volume and entry['inputs']==choice['inputs'],'further plan')
        require(fp('registration')=='c104f769a1847cb28ce7d238a74e5bc5026c194fd518b113c159efda6b43b533' and plan['series']==5
             and plan['scripts']['follow_stage.py']==entry['stage']and plan['scripts']['follow_trial.py']==entry['trial']
             and entry['methods']==plan['methods']+['selector'],'later study')
        for k,title in [('pfproof','Proof'),('pfseries','Series'),('pfpages','Pages')]:
            require(plan['apps'][k]==entry['files']['qa/PageFerry-'+title+'.html'],'app identity')
        rejected=read('decisions')
        require(fp('decisions')==plan['resolution']and fp('combined')==rejected['panels']
          and set(rejected['rows'])==set(combined['books']),'coincident intervals')
        for key,status in rejected['rows'].items():
            removed=sorted({i for maps in status['lost'].values()for group in maps for i in group})
            require(status['removed']==removed and status['kept']==combined['books'][key].get('n',0) and
              status['original']==status['kept']+len(removed)and all(1<=i<=status['original']for i in removed),'all coincidences removed')
    elif extra:
        entry=read('entry')
        adjustment=read('amend');rejected=read('decisions')
        require(fp('registration')=='174d6393de62edc13d5b6ef050489a6e1b34c8c1cd936950aa8afd6348d4e5b3'
           and fp('combined')=='c64a87e9c0770a45b2b2900113317f1acf1a5303ac74c51c259287593f3c5e20','fixed replication')
        require(fp('amend')=='0426bff21dbae8d115a8a7a6492483217d8df6f14f08faaf19801d0ff21c4e3f','preserved initial draw')
        require(fp('entry')=='742686347a4b6fdcc3dcff3f6c7694f7e3e86b13d7cad0c60c7b30b199a51a3d'
               and adjustment['prior']==fp('entry')and adjustment['initial']==fp('initial')and
               choice==dict(read('initial'),amend=fp('amend'))and plan['resolution']==fp('decisions'),'pre-score repair')
        require(plan['scripts']['amend_editions.py']==adjustment['code']and plan['scripts']['checked_stage.py']==adjustment['stage']and
              plan['scripts']['checked_trial.py']==adjustment['trial']and fp('amend')==rejected['operation']
              and fp('combined')==rejected['panels']and set(rejected['rows'])==set(combined['books']),'exact corrections')
        require(adjustment['trigger']=='ec31'and set(adjustment['first']['ec31'])=={'old','new'}and
             rejected['rows']['ec31']['lost']['old']and adjustment['rule']=='drop-all-same-source-or-destination-no-refill','duplicate check')
        for key,status in rejected['rows'].items():
            removed=sorted({i for maps in status['lost'].values()for group in maps for i in group})
            require(status['removed']==removed and status['kept']==combined['books'][key].get('n',0) and
                    status['original']==status['kept']+len(removed)and all(1<=i<=status['original']for i in removed),'all collisions removed')
            if key in adjustment['first']:
                earlier=adjustment['first'][key]
                require(status['attempt']==[earlier['old'],earlier['new']]and
                    (removed or status['attempt']==combined['books'][key]['input']),'identical first draw')
        require(entry['files']['dist/PageFerry-Series.html']=='db50a882c93714323eae734c855715a7f44ec6ad627f54a9c3e36861e21ee28a','reader release')
        require(fp('entry')==choice['entry'] and entry['books']==volume and plan['methods']+['selector']==entry['methods'],'replication plan')
        require(plan['apps']['pfseries']==entry['files']['qa/PageFerry-Series.html']and
                plan['series']==4 and plan['scripts']['edition_stage.py']==entry['stage']and
                plan['scripts']['edition_trial.py']==entry['trial'],'locked reader')
    else:
        require(fp('selection')=='879ac8c9caf4338a5af80894fabed63f9d8ef8cf903c8c4f028f1c1e38a70871'
            and fp('combined')=='40af1f3b4257e92b326cf910e497876dc49fe427e0fff686ca3da0d33cdfd49b'
            and fp('registration')=='22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814'
            and plan['series']==3,'annual registration')
        require(plan['apps']['pfcounter']=='7f406020240081abf1ab50c25bdaf64c9b362bacb3a3a605379b22f6f06bd9a4','folio reader')
    require(plan['apps']['pfproof']=='44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8'
            and plan['cloner']=='1.26.7'and plan['selectorsLock']==fp('selector/before'),'annual comparators')
    require(fp('combined')==plan['prep']and fp('selection')==source['source']==plan['registration']and
      fp('reference')==combined['plan']and set(volume)==set(choice['inputs'])==set(source['books'])and choice['window']==48,'panel origin')
    refs={};retained=Counter();available=0;pages=0
    for i,vol in enumerate(volume):
        s=source['books'][vol];sources=choice['inputs'][vol]
        require(set(sources)=={'CFR-'+str(year)+'-title'+vol+'.'+ext for year in (2024,2025)for ext in ['xml','pdf']},'four GPO inputs')
        if s.get('unavailable'):
            require(None in sources.values(),'missing book')
            continue
        require(all(hex64(h)for h in sources.values())and len(s['panels'])<=3,'annual sources')
        pages+=s['source']['physical']+s['target']['physical']
        for j,span in enumerate(s['panels']):
            key=prefix+str(i)+str(j)
            z=combined['books'][key]
            require(all(abs(u-x)>=48 and abs(v-y)>=48 for x,y,*_ in s['panels'][:j] for u,v in [span[:2]]),'disjoint pages')
            require(z['volume']==vol and z['label']==key and z['panel']==j and [z['source'],z['target'],*z['scarcity']]==span,'panel lookup')
            require(total(z['eligible'])==z['available']+total(z['discard']),'XML attrition')
            retained.update(z['discard']);available+=z['available']
            if z['status']=='empty':
                require(z['unselected']==z['available'],'no eligible highlights')
                continue
            require(z['status']=='ok'and 0<z['n']<=96 and z['n']==total(z['kind'])==total(z['quotas'])==z['available']-z['unselected']
                    and z['lock']==plan['books'][key]and all(hex64(x)for x in [z['lock'],z['truth'],*z['input']]),'available panel')
            refs[key]=z
    require(len(combined['books'])==sum(len(s.get('panels',[]))for s in source['books'].values()),'all slots')
    active=set(refs);sizes={k:v['n']for k,v in refs.items()}
    require(active==set(plan['books']),'every study pair')
    levels={'pf099':['pf099','pf099_top','pf099_all'],'gamma':['gamma','gamma_plain','gamma_all'],
            'maforn':['maforn','maforn_plain'],'pdfanno':['pdfanno','pdfanno_plain'],'selector':['hypothesis','quote']}
    if extra:del levels['pf099']
    for t in ('pfproof','pfseries'if extra else'pfcounter'):levels[t]=[t,t+'_top',t+'_all']
    for t in ('margin','zotero','margin11'):levels[t]=[t,t+'_top']
    for t in ('cloner','align','unique'):levels[t]=[t]
    if later:
        levels={k:levels[k]for k in ['pfproof','pfseries','gamma','zotero','margin11','selector']}
        levels['pfpages']=['pfpages','pfpages_top','pfpages_all']
    owners={key:group for group,values in levels.items()for key in values}
    proposals=defaultdict(dict);truth={};allitems=defaultdict(dict);counter=defaultdict(Counter);bybook=defaultdict(Counter)
    stamps=read('public/ledger');table=raw(root+'public/positions.csv')
    require(stamps['study']==fp('registration')and stamps['data']==digest(table)and hex64(stamps['reader']),'positions hash')
    require(set(stamps['checks'])=={k+'/'+t for k in active for t in levels},'attempts per method')
    require(set(plan['methods']+['selector'])==set(levels)and plan['selectors']==['hypothesis','quote'],'annual methods')
    failures=Counter();issues=Counter()
    for case,c in stamps['checks'].items():
        require(hex64(c['source'])and hex64(c['score']),'reopen provenance')
        k,t=case.split('/')
        if not c['ok']:failures[t]+=1
        issues[t]+=total(c['issues'])
    records=csv.DictReader(io.StringIO(table.decode('utf8')))
    require(records.fieldnames=='id method arm kind changed_page truth prediction result overlap90 body source'.split(),'annual location fields')
    buckets=defaultdict(lambda:defaultdict(Counter))
    namecheck=re.compile(r'p-?[0-9]+-[a-f0-9]{16}')
    arms=Counter();pairKinds=defaultdict(Counter);byArm=defaultdict(Counter)
    for d in records:
        key,arm,kind,t=d['id'],d['arm'],d['kind'],d['method']
        k,code=key.split('/')
        mark=int(code.split('-')[1])
        require(t in owners and k in active and code=='case-%04d'%mark and 1<=mark<=refs[k]['n']and key not in allitems[t],'one annual mark per mode')
        want,pred,label=d['truth'],d['prediction'],d['result']
        require(arm in ('short','digits','recurring','phrase','multi','different','near-change','unpaired'),'annual stratum')
        require(kind==('unknown'if arm=='unpaired'else'editorial'if arm=='different'else'printed'),'annual reference type')
        require(kind in ('printed','editorial','unknown')and
            truth.setdefault(key,(want,arm,kind,d['changed_page']))==(want,arm,kind,d['changed_page']),'same expected glyphs')
        known=kind!='unknown'
        require(bool(want)==known and (not want or namecheck.fullmatch(want))and (pred in ('','multiple')or namecheck.fullmatch(pred)),'position ids')
        require(d['changed_page']in (('0','1')if known else ('',))and d['overlap90']in (('0','1')if known else ('',))
                and d['body']in ('','0','1')and d['source']in ('','0','1'),'annual markers')
        eq=known and pred==want
        require((label=='exact')==eq and not(eq and d['overlap90']!='1'),'same glyphs after reopen')
        require(label in ('exact','defer','failed','blocked','duplicate','page','invalid','disjoint','extra','partial','shift','blank','placed_unknown','no_geometry'),'annual status '+label)
        require(bool(pred)==(label not in ('defer','failed','blocked','no_geometry'))and(label!='placed_unknown'or not known),'candidate presence')
        succeeded=stamps['checks'][k+'/'+owners[t]]['ok']
        if owners[t]!='selector':require((label not in ('failed','blocked'))==succeeded,'missing cases retained')
        proposals[t][key]=pred
        allitems[t][key]=(int(eq),int(bool(pred)),label,int(d['body']=='1'))
        if t=='pfproof':
            pairKinds[k][kind]+=1;arms[arm]+=1;byArm[k][arm]+=1
        groups=[kind,'arm-'+arm]
        if kind=='printed':groups+=['vol-'+k[2],'panel-'+k[-1],'off'if d['changed_page']=='1'else'on','leaf-'+k]
        if kind=='unknown':groups+=['other-'+k[2]]
        if known:
            groups+=['scored']
            bybook[t][k]+=int(eq)
        if label not in ('exact','defer'):counter[t][label]+=1
        for group in groups:
            buckets[group][t].update(n=1,placed=int(bool(pred)),exact=int(eq),wrong=int(bool(pred)and known and not eq),
              near=int(d['overlap90']=='1'),note=int(eq and d['body']=='1'),unknown=int(not known and bool(pred)),
              defer=int(label=='defer'),failed=int(label in ('failed','blocked')),invisible=int(label=='no_geometry'),
              source=int(d['source']=='1'))
    require(all(pairKinds[k]==refs[k]['kind']and byArm[k]==refs[k]['quotas']for k in active),'annual reference marginals')
    require(set(owners)==set(allitems)and all(set(v)==set(truth)for v in allitems.values()),'every selection measured in each configuration')
    require(len(truth)==total(sizes) and stamps['rows']==len(owners)*len(truth),'complete rows')

    raw1=read('decoder/all')
    stage=read('second/plan');second=read('second/index')
    require(raw1['plan']==read('decoder/before') and raw1['key']==fp('decoder/before')
            and raw1['plan']['study']==fp('registration')==stage['study']and stage['decoder']==fp('decoder/all')
            and second['plan']==fp('second/plan')and set(second['books'])==set(raw1['rows'])==active,'PDFium references')
    sums=defaultdict(Counter);joint=Counter()
    for k in active:
        record=second['books'][k]
        require(record['plan']==second['plan'],'reference signatures')
        for side in ['old','new']:
            r=record[side]
            want={i.split('/')[1]for i,(w,*_)in truth.items()if i.startswith(k+'/')and (w or side=='old')}
            initial=raw1['rows'][k][side]
            require(want==set(r['records'])==set(initial)and len(r['sizes'])==48,'second reference coverage')
            counts=Counter()
            for i,vals in r['records'].items():
                require(len(vals)==2 and vals[0]['literal']==initial[i]['match'] and isinstance(initial[i]['delta'],int),'character comparison')
                counts['n']+=1
                for u,kind in zip(vals,('ink','advance')):
                    counts[kind+'Raw']+=int(u['literal']);counts[kind+'Fixed']+=int(u['hyphen'])
                    require(0<=u['k']<=u['n'] and (u['k']or u['literal']==u['hyphen']),'only flagged discretionary glyphs')
            require(all(r['hist'][w]==v for w,v in counts.items()),'second reference subcounts')
            sums[side].update(r['hist'])
        for i in record['new']['records']:
            tag=tuple(record[side]['records'][i][0]['hyphen']for side in ['old','new'])
            joint['both'if all(tag)else'unclear']+=1
    require(dict(sums)==second['total'],'reader totals')
    links=read('second/review');check=read('second/audit')
    rb=raw(root+'second/reader.csv')
    require(links['study']==fp('registration')and links['ref']==fp('second/index')and links['ledger']==fp('public/ledger')and
            check['batch']==fp('second/review')and check['data']==digest(rb)and check['rows']==stamps['rows'],'pypdf readback')
    seen=set();delta=Counter();diffs=defaultdict(Counter);review=defaultdict(Counter)
    for d in csv.DictReader(io.StringIO(rb.decode('utf8'))):
        k,t=d['id'],d['method'];u=k,t
        require(k in truth and t in owners and u not in seen and d['primary']==allitems[t][k][2],'joined results')
        seen.add(u);main=d['primary']
        for s in ['ink','advance']:
            v=d[s]
            require(v in ('exact','defer','failed','blocked','duplicate','page','invalid','disjoint','extra','partial','shift','blank','placed_unknown','no_geometry','extent'),'second reader status')
            if main!=v:
                delta[s]+=1;diffs[t][s]+=1
                if (main=='exact')!=(v=='exact'):
                    delta[s+'Exact']+=1;diffs[t][s+('Plus'if v=='exact'else'Minus')]+=1
            if truth[k][2]=='printed':review[t][s]+=int(v=='exact')
            if main in ('failed','defer','duplicate','placed_unknown','page','invalid'):require(v==main,'stable type')
    require(len(seen)==check['rows']and delta==check['changed'],'second results complete')
    reader=dict(method={k:stage[k]for k in ('wrapper','pypdf','pdfium','mupdf')},totals=tidy(sums),both=dict(joint),
        delta=dict(delta),diffs=tidy(diffs),review=tidy(review),stamp=fp('second/audit'))
    compare='pfpages'if later else'pfseries'if extra else'pfcounter'
    pairs=defaultdict(Counter);changes=defaultdict(Counter)
    for k in active:
        old=buckets['leaf-'+k]['pfproof'];new=buckets['leaf-'+k][compare]
        pairs[k[2]].update(n=old['n'],old=old['exact'],new=new['exact'],won=int(new['exact']>old['exact']),lost=int(new['exact']<old['exact']))
    for id,(want,arm,kind,moved)in truth.items():
        old=allitems['pfproof'][id];new=allitems[compare][id]
        for k in (kind,'all'):
            changes[k].update(changed=int(old!=new or proposals['pfproof'][id]!=proposals[compare][id]),up=int(new[0]>old[0]),
                down=int(old[0]>new[0]),newOff=int(new[1]and not new[0]and proposals['pfproof'][id]!=proposals[compare][id]))
        for ext in ['_all','_top']:
            if allitems['pfproof'+ext][id]!=allitems[compare+ext][id]or proposals['pfproof'+ext][id]!=proposals[compare+ext][id]:
                changes['secondary'][ext]+=1
    # Release retention is relative to each earlier build. Neither
    # an older miss nor an older unresolved transfer must be hidden.
    base_checks={}
    for baseline in (['pfproof','pfseries']if later else['pfproof']):
        record=defaultdict(Counter)
        for id,(want,arm,kind,moved)in truth.items():
            earlier=allitems[baseline][id];now=allitems[compare][id]
            changed=proposals[baseline][id]!=proposals[compare][id]
            record[kind].update(n=1,gains=int(now[0]>earlier[0]),lost=int(earlier[0]>now[0]),
              different=int(changed),newTarget=int(changed and now[1]),newOff=int(changed and now[1]and not now[0]),
              inheritedOff=int(not changed and now[1]and not now[0]))
        base_checks[baseline]=tidy(record)
    primary=compare if extra else'pfproof'
    agreement=direct_pairs(allitems,truth,primary,[k for k in sorted(owners)if k!=primary])
    joint=defaultdict(Counter)
    # Count cases where taking an agreement between two
    # independent locators would STILL miss. Diagnostic only.
    for id,(want,arm,kind,moved)in truth.items():
        for k1,k2 in [('hypothesis','zotero'),('gamma_plain','zotero'),('gamma_plain','hypothesis'),(primary+'_all','zotero'),(primary+'_all','hypothesis')]:
            x,y=proposals[k1][id],proposals[k2][id]
            if not x or x=='multiple'or x!=y:continue
            for side in [kind]+([kind+'-held']if not proposals[primary][id]else[]):
                joint[k1+'+'+k2+'/'+side].update(n=1,exact=int(x==want),off=int(bool(want)and x!=want))
    return dict(modes=len(owners),agreement=agreement,joint=tidy(joint),against=base_checks,rows=stamps['rows'],reg=fp('registration'),removed=sum(len(v['removed'])for v in rejected['rows'].values())if extra else 0,ledger=fp('public/ledger'),pairs=len(refs),titles=volume,
        attempts=len(stamps['checks']),marks=len(truth),pages=pages,miss=dict(retained),supply=available,stages=dict(arms),
        groups={k:tidy(v)for k,v in buckets.items()},failures=dict(failures),issues=dict(issues),exceptions=tidy(counter),
        reader=reader,byVolume=tidy(pairs),changes=tidy(changes))


def counter_follow(raw):
    head='folio-check/'
    case=lambda k:json.loads(raw(head+k+'.json'))
    filehash=lambda k:digest(raw(head+k+'.json'))
    ledger=case('roster');data=case('verified');exam=case('counter-extra')
    base=ledger['entries'];q=filehash('roster')
    require(len(base)==33 and sum(v['before']for v in base.values())==149 and sum(v['n']for v in base.values())==2669,
        'isolated folio eligibility')
    require(data['plan']==q and set(data['table'])==set(base) and exam['session']==filehash('verified') and 
        filehash('verified')=='63a1ca40a2326c124f80210960208eae58f9a75eb13e31d0a70b67e3a5a1cef9' and
        ledger['app']=='7f406020240081abf1ab50c25bdaf64c9b362bacb3a3a605379b22f6f06bd9a4','isolated folio hash')
    examples={}
    for k,report in data['table'].items():
        require(report['plan']==q and report['status'] and hex64(report['session'])and
          set(report['results'])=={'pfproof','pfcounter'},'folio session')
        seen=set()
        for id,mode,expect,kind,literal,earlier,late in report['rows']:
            require((id,mode)not in seen and mode in ('','_top','_all')and kind and literal in (0,1),'folio selection')
            seen.add((id,mode))
            if earlier==late:continue
            require(k=='zh11' and not mode and earlier==['','defer',0]and late[2]==1 and
                ((expect==late[0]and late[1]=='exact')or(kind=='unknown'and expect=='abstain'and late[1]=='unsafe')),'counter change')
            examples[id]=(kind,late[1])
        require(len(seen)==3*base[k]['n'],'folio coverage')
    require(Counter(v[1]for v in examples.values())=={'exact':5,'unsafe':1} and len(exam['extra'])==6,'folio transfer')
    require(examples=={v['id']:(v['kind'],v['prior'])for v in exam['extra']}and
            all(v['sameText']and v['target']==v['source']+1 and v['oldLen']==v['newLen']>0 for v in exam['extra']),'folio reinspection')
    return dict(marked=2669,pairs=len(base),eligible=sum(v['before']for v in base.values()),same=len(examples),
        exact=5,unknown=1,coords=sum(v['sameLetters']for v in exam['extra']),plan=q,data=exam['session'])

def annual_controls(raw):
    read=lambda path:json.loads(raw('serial-controls/'+path+'.json'))
    plan=read('before')
    key=digest(raw('serial-controls/before.json'))
    final=json.loads(raw('checked/entry.json'))
    require(plan['versions']=={'pfproof':final['files']['qa/PageFerry-Proof.html'],
            'pfseries':final['files']['qa/PageFerry-Series.html']}and plan['seed']==193513,'controls version')
    require(plan['methods']==['pfproof','pfseries','gamma']and set(plan['locks'])==set(plan['cases'])=={'bt'+str(i)for i in range(4)}
        and all(hex64(x)for x in plan['locks'].values()),'controls plan')
    categories={k:t for t,ids in plan['types'].items()for k in ids}
    require(len(categories)==24 and set(categories)=={s for v in plan['cases'].values()for s in v},'controls scope')
    counts=defaultdict(lambda:defaultdict(Counter))
    ids={};seen=set();issues=Counter()
    for method in plan['methods']:
        record=read(method)
        modes={method,method+'_all',method+('_plain'if method=='gamma'else'_top')}
        require(key==record['study']and record['method']==method and set(record['groups'])==set(plan['cases']),'controls conditions')
        for name,entry in record['groups'].items():
            require(hex64(entry['source'])and len(entry['rows'])==288,'control outputs')
            issues[method]+=total(entry['issues'])
            for i,tag,m,want,sent,res,near in entry['rows']:
                idx=int(i[5:])-1;pair=name,i
                require(m in modes and (pair,m)not in seen and i=='case-%04d'%(idx+1)and 0<=idx<96 and
                    plan['cases'][name][idx//16]==tag and near in (0,1),'control row')
                seen.add((pair,m))
                require(ids.setdefault(pair,(want,tag))==(want,tag)and(want=='abstain')==(tag=='deleted'),'control reference')
                require((res=='exact')==(sent==want) and bool(sent)==(res not in ('failed','defer','blocked'))and
                   (res=='failed')==(entry['state']!='ok'),'control position')
                groups=[categories[tag],tag,'total']
                if tag=='folio':groups+=['absent'if idx//2%2==0 else'changed']
                for group in groups:
                    counts[group][m].update(n=1,placed=int(bool(sent)),defer=int(res=='defer'),exact=int(res=='exact'),
                       failed=int(res=='failed'),near=near,off=int(bool(sent)and res!='exact'))
    require(len(ids)==384 and len(seen)==3456,'controls denominator')
    return dict(study=key,count=len(ids),records=len(seen),issues=dict(issues),kinds=categories,
            groups={k:tidy(v)for k,v in counts.items()})
def edition_replay(raw):
    read=lambda path:json.loads(raw('serial-open/'+path+'.json'))
    plan=read('before');result=read('after')
    old=json.loads(raw('annual/registration.json'))
    book=json.loads(raw('annual/public/ledger.json'))
    final=json.loads(raw('checked/entry.json'))
    require(plan['app']==final['files']['qa/PageFerry-Series.html'] and
        result['study']==digest(raw('serial-open/before.json'))and
        plan['original']==digest(raw('annual/registration.json'))and set(old['books'])==set(result['checks'])==set(plan['records']),'original records')
    original={(r['id'],r['method'][7:]):r for r in csv.DictReader(io.StringIO(raw('annual/public/positions.csv').decode('utf8')))if r['method'].startswith('pfproof')}
    size=len(original);changes=defaultdict(Counter);counter=defaultdict(lambda:defaultdict(Counter))
    issues=Counter();missing=Counter()
    for k,d in result['checks'].items():
        require(plan['records'][k]==book['checks'][k+'/pfproof']['score']and hex64(d['session']),'frozen source')
        issues[k]=total(d['issues'])
        if not d['ok']:missing[k]=1
        for key,mode,kind,answer,earlier,prior,sent,res,near,body in d['rows']:
            v=original.pop((key,mode))
            require(v['kind']==kind and v['id'].startswith(k+'/')and v['truth']==answer and v['prediction']==earlier and
              v['result']==prior and body in (0,1)and near in (0,1),'same annual benchmark')
            require((res=='exact')==(bool(answer)and answer==sent) and bool(sent)==(res not in ('defer','failed','blocked'))
                and d['ok']==(res!='failed'),'annual prediction')
            groups=[kind,'vol-'+k[2]+'-'+kind,v['arm']]
            if mode:groups=[s+mode for s in groups]
            for t in groups:
                for method,pred,label in [('pfproof',earlier,prior),('pfseries',sent,res)]:
                    counter[t][method].update(n=1,placed=int(bool(pred)),exact=int(label=='exact'),wrong=int(bool(pred)and bool(answer)and label!='exact'),
                        defer=int(label=='defer'),failed=int(label=='failed'),unknown=int(bool(pred)and not answer))
                changes[t].update(changed=int(earlier!=sent),up=int(res=='exact'and prior!='exact'),down=int(res!='exact'and prior=='exact'),
                       unscored=int(not answer and bool(sent)and not earlier))
    require(size==3*1068 and not original,'all public edition outputs')
    return dict(study=result['study'],issues=dict(issues),failures=dict(missing),changes=tidy(changes),
                groups={k:tidy(v)for k,v in counter.items()},records=size)

def span_controls(raw):
    read=lambda path:json.loads(raw('span-controls/'+path+'.json'))
    plan=read('before')
    key=digest(raw('span-controls/before.json'))
    final=json.loads(raw('follow/entry.json'))
    require(plan['versions']=={'pfproof':final['files']['qa/PageFerry-Proof.html'],
            'pfseries':final['files']['qa/PageFerry-Series.html'],'pfpages':final['files']['qa/PageFerry-Pages.html']}and plan['seed']==879213,'controls version')
    require(plan['methods']==['pfproof','pfseries','pfpages','gamma']and set(plan['locks'])==set(plan['cases'])=={'ct'+str(i)for i in range(3)}
        and all(hex64(x)for x in plan['locks'].values()),'controls plan')
    categories={k:t for t,ids in plan['types'].items()for k in ids}
    require(len(categories)==18 and set(categories)=={s for v in plan['cases'].values()for s in v},'controls scope')
    counts=defaultdict(lambda:defaultdict(Counter))
    ids={};seen=set();issues=Counter()
    for method in plan['methods']:
        record=read(method)
        modes={method,method+'_all',method+('_plain'if method=='gamma'else'_top')}
        require(key==record['study']and record['method']==method and set(record['groups'])==set(plan['cases']),'controls conditions')
        for name,entry in record['groups'].items():
            require(hex64(entry['source'])and len(entry['rows'])==144,'control outputs')
            issues[method]+=total(entry['issues'])
            for i,tag,m,want,sent,res,near in entry['rows']:
                idx=int(i[5:])-1;pair=name,i
                require(m in modes and (pair,m)not in seen and i=='case-%04d'%(idx+1)and 0<=idx<48 and
                    plan['cases'][name][idx//8]==tag and near in (0,1),'control row')
                seen.add((pair,m))
                require(ids.setdefault(pair,(want,tag))==(want,tag)and(want=='abstain')==(tag=='deleted'),'control reference')
                require((res=='exact')==(sent==want) and bool(sent)==(res not in ('failed','defer','blocked'))and
                   (res=='failed')==(entry['state']!='ok'),'control position')
                groups=[categories[tag],tag,'total']
                if tag=='folio':groups+=['absent'if idx//2%2==0 else'changed']
                for group in dict.fromkeys(groups):
                    counts[group][m].update(n=1,placed=int(bool(sent)),defer=int(res=='defer'),exact=int(res=='exact'),
                       failed=int(res=='failed'),near=near,off=int(bool(sent)and res!='exact'))
    require(len(ids)==144 and len(seen)==1728,'controls denominator')
    return dict(study=key,count=len(ids),records=len(seen),issues=dict(issues),kinds=categories,
            groups={k:tidy(v)for k,v in counts.items()})

def span_replay(raw):
    read=lambda path:json.loads(raw('span-open/'+path+'.json'))
    plan=read('before');result=read('after')
    old=json.loads(raw('checked/registration.json'))
    book=json.loads(raw('checked/public/ledger.json'))
    final=json.loads(raw('follow/entry.json'))
    require(plan['app']==final['files']['qa/PageFerry-Pages.html'] and
        result['study']==digest(raw('span-open/before.json'))and
        plan['original']==digest(raw('checked/registration.json'))and set(old['books'])==set(result['checks'])==set(plan['records']),'original records')
    original={(r['id'],r['method'][8:]):r for r in csv.DictReader(io.StringIO(raw('checked/public/positions.csv').decode('utf8')))if r['method'].startswith('pfseries')}
    size=len(original);changes=defaultdict(Counter);counter=defaultdict(lambda:defaultdict(Counter))
    issues=Counter();missing=Counter()
    for k,d in result['checks'].items():
        require(plan['records'][k]==book['checks'][k+'/pfseries']['score']and hex64(d['session']),'frozen source')
        issues[k]=total(d['issues'])
        if not d['ok']:missing[k]=1
        for key,mode,kind,answer,earlier,prior,sent,res,near,body in d['rows']:
            v=original.pop((key,mode))
            require(v['kind']==kind and v['id'].startswith(k+'/')and v['truth']==answer and v['prediction']==earlier and
              v['result']==prior and body in (0,1)and near in (0,1),'same annual benchmark')
            require((res=='exact')==(bool(answer)and answer==sent) and bool(sent)==(res not in ('defer','failed','blocked'))
                and d['ok']==(res!='failed'),'annual prediction')
            groups=[kind,'vol-'+k[2]+'-'+kind,v['arm']]
            if mode:groups=[s+mode for s in groups]
            for t in groups:
                for method,pred,label in [('pfseries',earlier,prior),('pfpages',sent,res)]:
                    counter[t][method].update(n=1,placed=int(bool(pred)),exact=int(label=='exact'),wrong=int(bool(pred)and bool(answer)and label!='exact'),
                        defer=int(label=='defer'),failed=int(label=='failed'),unknown=int(bool(pred)and not answer))
                changes[t].update(changed=int(earlier!=sent),up=int(res=='exact'and prior!='exact'),down=int(res!='exact'and prior=='exact'),
                       unscored=int(not answer and bool(sent)and not earlier))
    require(size==3*1726 and not original,'all public edition outputs')
    return dict(study=result['study'],issues=dict(issues),failures=dict(missing),changes=tidy(changes),
                groups={k:tidy(v)for k,v in counter.items()},records=size)

def direct_pairs(data,truth,chosen,versus):
    # Primary answers must both refer to precisely the same task. Group
    # correlated selections before aggregating. Retain all bad/missing
    # placements and the cases where only the comparator succeeds.
    import collections
    def label(one):
        if one[0]:return 'ok'
        if one[1]:return 'off'
        return 'none'
    def one(A,B):
        pair=collections.defaultdict(collections.Counter)
        for q,meta in truth.items():
            if meta[2]!='printed':continue
            t=(data[A][q],data[B][q]);u,v=map(label,t)
            for ix in [q[2],q[:4],'all']:
                piece=pair[ix]
                delta=int(u=='ok')-int(v=='ok')
                piece['n']+=1
                piece[u+'-'+v]+=1
                piece['delta']+=delta
        totals=dict(pair.pop('all'))
        panels={n:d for n,d in pair.items() if len(n)==4}
        titles={n:d for n,d in pair.items() if len(n)==1}
        def sums(x):
            return dict(positive=sum(d['delta']>0 for d in x),equal=sum(d['delta']==0 for d in x),
                negative=sum(d['delta']<0 for d in x),
                macroPts=round(100*sum(d['delta']/d['n']for d in x)/len(x),4))
        without=[totals['delta']-d['delta']for d in titles.values()]
        return dict(counts=totals,byTitle={n:dict(d) for n,d in sorted(titles.items())},
             panel=sums(list(panels.values())),title=sums(list(titles.values())),
             omitOneTitle=[min(without),max(without)])
    return {m:one(chosen,m)for m in versus}

def pages_sample(raw):
    pair=raw('pages-sample/before.json')
    plan=json.loads(pair);out=json.loads(raw('pages-sample/after.json'))
    later=json.loads(raw('follow/entry.json'))
    require(digest(pair)==out['before']=='393eac2cdd5915f9e7f48c7ddfffa0feb912dc5452022ba1818a46e5379395f3'
      and plan['app']==later['files']['qa/PageFerry-Pages.html'] and plan['public']==later['files']['dist/PageFerry-Pages.html'],'frozen later papers')
    wanted={'world-follow':(15,44),'world-supplement':(7,106),'world-reprints':(11,176),'guides-cn':(13,2175),'proceedings':(32,1875),'bind40':(40,941)}
    files={};answers={}
    require(set(plan['ref'])=={'proof-text','proof-external'},'comparison sources')
    for f,h in plan['ref'].items():
        a,b=[raw(f+'/'+nm+'.json')for nm in ('roster','verified')]
        require(h==[digest(a),digest(b)],'original signatures')
        first=json.loads(a)['entries'];old=json.loads(b)['table']
        for k,t in first.items():
            if t['dataset']not in wanted:continue
            require(k not in files and t['dataset']==t['group'],'unique tests')
            answers[k]=old[k]['rows']
            files[k]=dict(n=t['n'],signature=t['signature'],sample=t['dataset'],parent=f,inputs=t['inputs'],truth=t['reference'])
    require(files==plan['cases']and set(files)==set(out['pairs']),'old and new inputs')
    units=Counter();counts=Counter();stats=defaultdict(Counter);faults=Counter()
    for k,t in sorted(files.items()):
        result=out['pairs'][k];source=t['sample']
        units[source]+=t['n'];counts[source]+=1
        require(result['before']==out['before']and result['n']==len(answers[k])==3*t['n']and hex64(result['log']),'readback ledger')
        changes={(idx,mode):(v,w)for idx,mode,v,w in result['changes']}
        require(len(changes)==len(result['changes']),'unique changed flags')
        faults[source]+=total(result['issues'])
        for idx,mode,want,kind,literal,ignored,earlier in answers[k]:
            a,b=changes.pop((idx,mode),(earlier,earlier))
            require(a==earlier and (a[0]==want)==(a[1]=='exact')and (b[0]==want)==(b[1]=='exact')and
               b[2]in(0,1)and (b[1]=='failed')==bool(not result['ok']),'later notes')
            known=want!='abstain'
            for group in ['any','unknown'if not known else('same'if literal else'edit'),'known'if known else'noAnswer']:
                name=source+'/'+(mode[1:]or'auto')+'/'+group
                stats[name].update(n=1,earlier=int(a[1]=='exact'),exact=int(b[1]=='exact'),failed=int(b[1]=='failed'),off=int(known and bool(b[0])and b[0]!=want),
                     changed=int(a!=b),placed=int(bool(b[0])),body=int(b[2]),firstOff=int(known and bool(a[0])and a[0]!=want))
        require(not changes,'each change consumed')
    require({g:(counts[g],units[g])for g in counts}==wanted,'paper and manual units')
    return dict(reg=digest(pair),app=plan['public'],counts=dict(counts),units=dict(units),stats=tidy(stats),issues=dict(faults))

def paragraph_keys(raw,fields):
    """Sensitivity check. Preserve the original XML keys for the main scores."""
    pref='keys-check/'
    table=lambda name:raw(pref+name+'.json')
    study=json.loads(table('plan'))
    code=digest(table('plan'))
    require(study['rule']=='strip-designator-once-min40-exact-body-unique'and hex64(study['script']),'designator rule')
    observations={};tally=Counter();causes=defaultdict(Counter)
    modes=defaultdict(Counter)
    checks={'annual':'bc5e3916bc19ec4a1033036a9fc736d7570cff3c3fe317753151ea37c83d6691',
      'checked':'451323f9f707d43c2d92fd3a04d9eb59b8999195fd0dfb0d161e0a2b5b51f10d',
      'follow':'5126eeab494cc81794bf7f0b3a3f51d30e771d4197566dfb4e18a4fc4acfddf4'}
    for name,public in [('annual','annual'),('checked','editions'),('follow','follow')]:
        group=fields[public]
        phase=json.loads(table(name))
        require(digest(table(name))==checks[name] and phase['plan']==code and study['locks'][name]==group['reg'],'same paragraph study')
        answers={d[0]:d[1:]for d in phase['rows']}
        require(len(answers)==len(phase['rows'])==group['marks'],'assessment population')
        for i,(arm,kind,info,want,alt)in answers.items():
            tally[kind]+=1
            causes[kind][info]+=1
            require((not want)==(kind=='unknown')and (not alt or info in ['outside-key','different-label']and alt!=want),'lookup classes')
            if alt:observations[i]=dict(registered=want,alternative=alt,reading=info,source=name)
        matched=Counter()
        for row in csv.DictReader(io.StringIO(raw(name+'/public/positions.csv').decode('utf8'))):
            i=row['id'];t=row['method'];arm,kind,info,want,alt=answers[i]
            require([arm,kind,want]==[row['arm'],row['kind'],row['truth']],'matching reference rule')
            matched[i]+=1
            if alt and kind=='printed':
                pred=row['prediction']
                modes[t].update(n=1,primary=int(want==pred),alternative=int(alt==pred),other=int(bool(pred)and pred not in (alt,want)),
                    withheld=int(not pred),failure=int(row['result']in ('failed','blocked','no_geometry')))
        require(set(matched)==set(answers)and all(n==group['modes']for n in matched.values()),'all results joined')
    require(set(observations)=={'fc41/case-0021'}and set(modes)==set(fields['follow']['groups']['printed']),'all disagreement cases')
    for m,d in modes.items():
        g=fields['follow']['groups']['printed'][m]
        exact=g['exact']+d['alternative']-d['primary']
        d.update(newExact=exact,newOff=g['placed']-exact)
    return dict(n=total(tally),groups=dict(tally),reasons=tidy(causes),examples=observations,affected=tidy(modes),study=code)

def newest_contrast(fields):
    f=fields['follow']
    ctrl=fields['spanControls']['groups']
    primary=f['groups']['printed']['pfpages']
    bases={}
    for k,t in f['against'].items():
        row=f['agreement'][k]
        counts=row['counts']
        gains=counts.get('ok-none',0)+counts.get('ok-off',0)
        losses=counts.get('none-ok',0)+counts.get('off-ok',0)
        require(gains==t['printed']['gains']and losses==t['printed']['lost']and
               gains-losses==counts['delta'] and t['printed']['inheritedOff']+t['printed']['newOff']==primary['wrong'],'title effects')
        bases[k]=dict(noLoss=not losses,noNewError=not t['printed']['newOff'],
           noOther=not(t['editorial']['newTarget']or t['unknown']['newTarget']))
    pre=f['agreement']['pfproof']['title']
    rules=dict(atLeastTwo=pre['positive']>=2,compareDesk=all(bases['pfproof'].values()),
        compareSeries=all(bases['pfseries'].values()),noFailure=not primary['failed']and not ctrl['total']['pfpages']['failed'],
        controls=not ctrl['review']['pfpages']['placed']and ctrl['pass']['pfpages']['exact']==ctrl['pass']['pfpages']['n'])
    return dict(rules=rules,baselines=bases,advance=all(rules.values()))

def budget_records(raw,include_editions=True):
    """No predictions scored here. Construct the two decisions for the
    same source in the same order, before deciding which items to review.
    Keep unscorable and edited records in the simulated review queues.
    """
    get=lambda k:json.loads(raw(k+'.json'))
    slots={}
    for key in ('proof-text','proof-external'):
        plans=get(key+'/roster')['entries']
        tables=get(key+'/verified')['table']
        for book,spec in plans.items():
            name=spec['group']
            if name not in ('bind40','world-reprints','world-supplement','world-follow','guides-cn','proceedings'):continue
            for i,mode,want,kind,lit,old,new in tables[book]['rows']:
                if mode not in ('','_all'):continue
                t=(name,book+'/'+i,'pfproof'+mode)
                require(t not in slots,'unique reader event')
                slots[t]=(want if want!='abstain'else'',new[0],new[1])
    names={'bind40':941,'guides-cn':2175,'proceedings':1875,'world-reprints':176,
           'world-supplement':106,'world-follow':44}
    if include_editions:names.update(annual=1068,checked=1726,follow=1698)
    out={}
    for name,n in names.items():
        late=name in ('annual','checked','follow')
        path=name+('/ledger/results.csv'if name=='bind40'else'/public/positions.csv')
        records=csv.DictReader(io.StringIO(raw(path).decode('utf-8')))
        index=defaultdict(dict);ref={};groups=defaultdict(Counter)
        methods={'gamma_plain','gamma_all'}
        if late:methods.update(['pfproof','pfproof_all'])
        for d in records:
            k=d['id'];method=d['method']
            if method not in methods:continue
            reg=(d['truth'],d['kind'])
            require(ref.setdefault(k,reg)==reg and method not in index[k],'queue target and identity')
            index[k][method]=(reg[0],d['prediction'],d['outcome']if name=='bind40'else d['result'])
        require(len(ref)==n,'queue length')
        paired={'desk':[],'gamma':[]};files=Counter();kinds=Counter()
        for i,(target,kind)in sorted(ref.items()):
            cell=index[i]
            if not late:
                for k in ('pfproof','pfproof_all'):cell[k]=slots.pop((name,i,k))
            file,mark=i.split('/')
            require(re.fullmatch('case-[0-9]{4}',mark)and all(v[0]==target for v in cell.values()),'range agreement')
            files[file]+=1
            # Paper 40 has a separate, historically registered all-known
            # review exercise; retain all its original targets. For reading
            # selections use all known ranges, including two joined words.
            eligible=bool(target)and (name=='bind40'or name.startswith('world-')or kind in ('printed','shorter'))
            segment='score'if eligible else'other'if target else'unknown'
            kinds[segment]+=1
            for m,default,first in [('desk','pfproof','pfproof_all'),('gamma','gamma_plain','gamma_all')]:
                _,pred,res=cell[default];_,one,state=cell[first]
                require(res not in ('failed','blocked','no_geometry')and state not in ('failed','blocked','no_geometry'),'queue excludes no failures')
                require(not eligible or (res=='exact')==(target==pred)and(state=='exact')==(target==one),'queue position')
                if eligible:
                    code=('A'if target==pred else'B')if pred else('C'if one==target else'D')
                elif target:code='E'if pred else'F'
                else:code='G'if pred else'H'
                paired[m].append(code)
                groups[m].update(auto=int(bool(pred)),held=int(not pred),hit=int(code=='A'),off=int(code=='B'),fixed=int(code in 'BD'),
                  suggested=int(code=='C'),remaining=int(code=='D'),outside=int(code=='E'),unknown=int(code=='G'),
                  allExact=int(eligible and one==target),different=int(eligible and pred!=''and pred!=one))
        require(all(not t['different'] for t in groups.values()),'automatic and first positions differ')
        require(all(len(x)==n for x in paired.values())and sum(files.values())==n,'source accounting')
        data={k:[''.join(v[i:i+256])for i in range(0,n,256)]for k,v in paired.items()}
        out[name]=dict(n=n,kinds=dict(kinds),methods=tidy(groups),events=data,papers=dict(sorted(files.items())))
    require(not slots,'missing review event')
    return out

def wait_replay(raw):
    """Longer waits in two files only. The main trial stays time-limited."""
    key=digest(raw('annual-delay/before.json'))
    read=lambda k:json.loads(raw('annual-delay/'+k+'.json'))
    plan=read('before')
    require(key=='213ba72bdf54efc29ea398b4a55254d155b364dcf453732ea1174eeca25c5984'and
       plan['initial']==360 and plan['retry']==1500 and set(plan['attempts'])=={'cc00','ec00'},'waiting plan')
    out={}
    for pair,(block,reg,lock,source)in plan['attempts'].items():
        initial=json.loads(raw(block+'/registration.json'))
        ledger=json.loads(raw(block+'/public/ledger.json'))
        records=plan['candidates'][block]
        require(reg==digest(raw(block+'/registration.json'))and sorted(records)==sorted(initial['books'])[:8]
           and lock==initial['books'][pair]and pair==next(k for k,t in sorted(records.items())if t[2]=='TimeoutExpired'and not t[1]),'sample of early timeouts')
        for k,s in records.items():
            info=ledger['checks'][k+'/pdfanno']
            require(info['source']==s[0]and info['ok']==s[1],'unaltered timeout session')
        q=read(pair)
        require(q['script']==key and q['pair']==pair and hex64(q['retry'])and source==records[pair][0]and
           bool(q['success'])==(q['outcome']=='')and q['elapsed']>=0,'supplemental record')
        cells={(t['id'],t['method']):t for t in csv.DictReader(io.StringIO(raw(block+'/public/positions.csv').decode('utf8')))
                if t['method']in ('pdfanno','pdfanno_plain')and t['id'].startswith(pair+'/')}
        n=len(cells);groups=defaultdict(Counter)
        for i,mode,ref,pred,res,near in q['rows']:
            p=cells.pop((i,mode));t=p['kind'];known=t!='unknown'
            require(p['truth']==(ref if known else'')and p['result']=='failed'and not p['prediction']and
               bool(q['success'])==(res!='failed')and near in (0,1),'same attempted selection')
            require(known==(ref!='abstain')and (res=='exact')==(known and pred==ref),'same selection ID')
            groups[mode+'/'+t].update(n=1,exact=int(res=='exact'),off=int(known and bool(pred)and res!='exact'),
                placed=int(bool(pred)),overlap=int(near),defer=int(res=='defer'),failed=int(res=='failed'))
        require(n==len(q['rows'])>0 and not cells,'longer queue')
        out[pair]=dict(records=n,attempt=source,repeat=q['retry'],elapsed=q['elapsed'],reason=q['outcome'],
            success=q['success'],issues=q['issues'],groups=tidy(groups))
    return dict(plan=key,trial=out)
