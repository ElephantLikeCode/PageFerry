"""Supplementary analyses. The primary denominators stay unchanged.
Operate on the public row fields only, ignoring text and host paths.
"""
import csv,io,json,hashlib,re
from collections import Counter,defaultdict
def check(ok,k):
    if not ok:raise ValueError('Supplementary analysis: '+str(k))
def digest(blob):return hashlib.sha256(blob).hexdigest()
def conflicting(read,group,later=False):
    base=group+'/'
    headings=json.loads(read(base+'window-audit/labels.json'))
    issues={k:v for k,v in headings.items() if v['label']=='conflict'}
    check(all(v['window']and v['previous']and v['window']!=v['previous']for v in issues.values()),group)
    if not issues:return {}
    parts=['ledger/','selector/final/']+(['post83/']if later else[])
    totals=defaultdict(Counter)
    seen={}
    for prefix in parts:
        for x in csv.DictReader(io.StringIO(read(base+prefix+'results.csv').decode('utf8'))):
            key=x['id']
            if key not in issues:continue
            case=issues[key]
            check(x['unique_page']=='1'and x['truth']==case['previous'],key)
            value=x['prediction']
            seat=(key,x['method'])
            if seat in seen:
                check(prefix=='post83/'and seen[seat]==value,seat)
                continue
            seen[seat]=value
            q=totals[x['method']]
            q['n']+=1
            q['reference']+=value==case['previous']
            q['window']+=value==case['window']
            q['other']+=value not in ('',case['previous'],case['window'])
            q['hold']+=not value
    check(all(v['n']==len(issues)==v['reference']+v['window']+v['other']+v['hold']for v in totals.values()),group)
    return dict(n=len(issues),tools=dict(totals))
def repeats(read,hashes):
    def raw(k):return read('shelf/'+k)
    def get(k):return json.loads(raw(k))
    first=get('registration.json')
    receipt=get('ledger/verified.json')
    method=get('detached/prior.json')
    table=get('detached/tables.json')
    check(table['seal']==digest(raw('detached/prior.json')),1)
    check(method['case']==first['books']['sh01']and digest(raw('registration.json'))==method['source'],2)
    for tag,v in method['first'].items():check(receipt['scores'][tag+'/sh01']['run']==v,tag)
    check(method['apps']=={k:hashes['app'+k[-3:]]for k in ['view083','view084']},3)
    check(set(method['tools'])==set(table['runs'])=={'view083','view084','zotero','margin11'},4)
    old={x['id']:x['truth']for x in csv.DictReader(io.StringIO(raw('ledger/results.csv').decode('utf8')))
        if x['id'].startswith('sh01/')and x['method']=='pf083'}
    check(len(old)==92,5)
    summary={}
    for tag,t in table['runs'].items():
        q=Counter()
        check(len(t['labels'])==92 and t['time']>=0,tag)
        for k,(ref,pred,outcome)in t['labels'].items():
            # The main public ledger spells an unsupported target 'unverified'.
            # The detached trial stores the underlying scorer sentinel.
            check(old[k]==('unverified'if ref=='abstain'else ref),k)
            q['failed']+=outcome=='failed'
            if ref=='abstain':
                q['unknown']+=1
                q['proposed']+=bool(pred)
            else:
                q['known']+=1
                q['hit']+=outcome=='exact'
                q['wrong']+=outcome not in ('defer','exact','failed')
                check((pred==ref)==(outcome=='exact'),k)
        check(q['known']==18 and q==t['tally'],tag)
        summary[tag]=dict(time=t['time'],ok=t['ok'],**dict(q))
    patch=get('selector/transport.json');proof=get('selector/transport-proof.json')
    check(patch['lock']==first['selectorSeal']==digest(raw('selector/before.json')),6)
    check(patch['original']==get('selector/before.json')['code']['hypo_trial.mjs'],7)
    check(patch['group']=='shelf'and proof['trial']==patch['trial']and proof['same'],8)
    return summary
