"""Verify the portable public data package. Standard library only.
This is an aggregate consistency check, not a substitute for PDF readback.
Run under ordinary Python without -O, from any directory.
"""
import csv, hashlib, io, json, re, sys, zipfile
from pathlib import Path
from collections import Counter, defaultdict

def check(expr, key):
    if not expr:
        raise ValueError("Inconsistent public record " + str(key))

def digest(blob):
    return hashlib.sha256(blob).hexdigest()

def validate(tables, locks, stream, expected_rows):
    counts = defaultdict(Counter)
    paired = defaultdict(dict)
    targets = defaultdict(dict)
    by_note = defaultdict(Counter)
    records = 0
    inp = csv.DictReader(stream)
    for r in inp:
        records += 1
        g, m, key = r["group"], r["method"], r["id"]
        query = (g, m, key)
        book, note = key.split("/")
        check(m in tables[g]["results"] and book in locks, query)
        check(re.fullmatch("case-[0-9]+", note), query)
        truth = r["truth"]
        check(truth == targets[g].setdefault(key, truth), query)
        pos = r["unique_page"] == "1"
        check(pos == (truth not in ("abstain","unverified")), query)
        check(key not in paired[g, m], query)
        pred, outcome = r["prediction"], r["outcome"]
        c = counts[g, m]
        c["total"] += 1
        by_note[g, m][book] += 1
        if not pos:
            paired[g, m][key] = None
            c["negative:"+r["kind"]] += 1
            if pred:
                c["unsafe:"+r["kind"]] += 1
            check(not r["exact"] and not r["overlap90"], query)
            continue
        check(r["exact"] in ("0", "1"), query)
        ok = truth == pred
        check(ok == (r["exact"] == "1") == (outcome == "exact"), query)
        check(not ok or r["overlap90"] == "1", query)
        paired[g, m][key] = ok
        c["n"] += 1
        c["exact"] += int(ok)
        c["near"] += int(r["overlap90"])
        c["miss"] += int(bool(pred) and not ok)
        c["defer"] += int(outcome == "defer")
        c["block"] += int(outcome == "blocked")
        c["fail"] += int(outcome == "failed")
        c["noGeom"] += int(outcome == "no_geometry")
        c["withNote"] += int(ok and r["body_ok"] == "1")
    check(expected_rows is None or records == expected_rows, "record count")
    covered = set()
    for g, item in tables.items():
        info = item["info"]
        base = info["base"]
        ref = paired[g, base]
        check(len(ref) == info["n"], g)
        for m, row in item["results"].items():
            c = counts[g, m]
            for k in ("total","n","exact","near","miss","defer","block","fail","noGeom","withNote"):
                check(c[k] == row[k], (g, m, k, c[k], row[k]))
            for k, n in row.get("negative", {}).items():
                check(c["negative:"+k] == n, (g, m, k))
                check(c["unsafe:"+k] == row["unsafe"].get(k, 0), (g, m, "unsafe", k))
            if 'unknown' in row:
                check(c['negative:unknown']==row['unknown'] and c['unsafe:unknown']==row['unverified'],(m,'unverified'))
            for name, size in by_note[g, m].items():
                check(size == locks[name]["size"], (g, m, name))
                covered.add(name)
            actual = paired[g, m]
            check(actual.keys() == ref.keys(), (g, m))
            pair = row.get("comparison")
            if pair is not None:
                counter = Counter((v, actual[k]) for k, v in ref.items() if v is not None)
                for name, hit in [("both",(1,1)),("a",(1,0)),("b",(0,1)),("neither",(0,0))]:
                    check(counter[hit] == pair[name], (g, m, name))
                check(abs(pair["gain"] - (pair["a"]-pair["b"])/pair["n"]) <= 0.000051, (g, m))
    check(covered == set(locks), "public inputs")
    return len(tables), len(covered), records


def data_frame(z,path):
    return csv.DictReader(io.StringIO(z.read(path).decode('utf-8-sig')))

def crosscheck(name, totals, expected, fields):
    for field in fields.split():
        check(totals[field]==expected.get(field,0),(name,field,totals[field],expected.get(field,0)))

def validate_ink(z, folder, stats,marks=3498,strokes=4257):
    counter=defaultdict(Counter); sets=defaultdict(dict); labels={}
    count=0
    for r in data_frame(z,folder+"results.csv"):
        m,i=r['method'],r['id']
        check(m in stats and i not in sets[m],(m,i))
        key=folder+m
        count+=1
        sets[m][i]=1
        label=r['truth']
        check(labels.setdefault(i,label)==label,(m,i,label))
        v=counter[m];v['n']+=1
        v['records']+=int(r['written'])
        v['strokes']+=int(r['strokes'])
        if label!='keep':
            v['negative:'+label]+=1
            v['placed:'+label]+=int(int(r['written'])>0)
            v['failedNegative']+=int(r['failed'])
            continue
        v['known']+=1
        v['attempt']+=int(int(r['written'])>0)
        v['withheld']+=int(r['state']=='defer')
        v['unavailable']+=int(r['failed'])
        for k in ['exact','position','visible','color']:v[k]+=int(r[k])
        check(int(r['exact'])<=int(r['position'])<=int(r['page']),key)
    check(set(stats)==set(counter),folder)
    for m,c in counter.items():
        s=stats[m]
        check(len(sets[m])==marks and c['strokes']==strokes,(m,'full test split'))
        crosscheck(folder+m,c,s,'n known records attempt position exact color visible unavailable withheld failedNegative')
        for cat,number in s['negative'].items():
            check(number==c['negative:'+cat],(folder,m,cat))
            check(s['placed'].get(cat,0)==c['placed:'+cat],(folder,m,cat))
    return count

def validate_objects(z, folder, stats):
    counter=defaultdict(Counter); pairs=defaultdict(set);categories={}
    count=0
    for r in data_frame(z,folder+"results.csv"):
        m,i=r['method'],r['id']
        check(m in stats and i not in pairs[m],(m,i))
        pairs[m].add(i);count+=1
        lab=(r['truth'],r['kind'],r['parent'])
        check(categories.setdefault(i,lab)==lab,(m,i,'class'))
        c=counter[m];c['n']+=1
        c['attempted']+=int(r['n'])
        status=r['status']
        if r['truth']!='keep':
            c['risk']+=int(r['attempt'])
            c['failedUnsafe']+=int(status=='failed')
            continue
        c['unique']+=1
        c['exact']+=int(r['exact'])
        c['miss']+=int(r['attempt'])-int(r['exact'])
        c['absent']+=int(status=='missing')
        c['fail']+=int(status=='failed')
        c['parents']+=int(int(r['children'])>0)
        c['threads']+=int(int(r['children'])>0 and r['whole']=='1')
        c['edges']+=int(bool(r['parent']))
        c['bound']+=int(r['complete_link'])
        check(bool(int(r['exact']))==(status=='exact'),(m,i))
    check(set(counter)==set(stats),folder)
    for m,c in counter.items():
        check(pairs[m]==set(categories),m)
        crosscheck(folder+m,c,stats[m],'n attempted unique exact miss absent fail risk failedUnsafe parents threads edges bound')
    glyph=folder+'glyph/'
    if glyph+'results.csv'in z.namelist():
        table=json.loads(z.read(glyph+'tables.json'))
        perf=defaultdict(Counter)
        for r in data_frame(z,glyph+'results.csv'):
            m=r['method'];check(r['id']in pairs[m],m)
            s=perf[m];s['n']+=1
            s['exact']+=int(r['exact']);s['visual']+=int(r['fidelity'])
            s['recovered']+=int(r['exact']=='0'and r['fidelity']=='1')
            s['lost']+=int(r['exact']=='1'and r['fidelity']=='0')
            count+=1
        check(set(perf)==set(table)==set(stats),glyph)
        for m,c in perf.items():
            check(c['n']==stats[m]['unique'] and c['exact']==stats[m]['exact'],m)
            crosscheck(folder+m,c,table[m],'n exact visual recovered lost')
    return count

def validate_sample(z,table):
    counts=defaultdict(Counter);ids=defaultdict(set)
    for r in data_frame(z,'audit/results.csv'):
        m=r['method'];k=r['id']
        check(k not in ids[m],(m,k));ids[m].add(k)
        part=r['kind'].replace('audit_','')
        if part=='open':part='unknown'
        check(part in ['unknown','removed','same','revised'],part)
        c=counts[m,part]
        c['total']+=1
        c['fail']+=int(r['outcome']=='failed')
        c['noGeom']+=int(r['outcome']=='no_geometry')
        c['placed']+=int(bool(r['prediction']))
        if r['unique_page']=='1':
            c['n']+=1
            c['exact']+=int(r['exact'])
            c['near']+=int(r['overlap90'])
            c['miss']+=int(bool(r['prediction'])and r['exact']=='0')
    check(set(table)==set(ids),'secondary adjudication')
    for m,s in table.items():
        check(len(ids[m])==166,m)
        for part in ['same','revised','removed','unknown']:
            fields='total fail noGeom '+('n exact near miss'if part in ('same','revised')else'placed')
            crosscheck(m+part,counts[m,part],s[part],fields)
        for k in ('total','n','exact','near','miss','fail','noGeom'):
            check(s['scored'][k]==s['same'][k]+s['revised'][k],(m,'scored',k))
    return len(table)*166

def validate_scans(z,part,extra=None):
    prefix=extra[0] if extra else 'scans/'
    def get(file):return json.loads(z.read(prefix+file+'.json'))
    spec=extra[1] if extra else get('before')
    cases=extra[2] if extra else get('ready')['inputs']
    summary=get('tables')
    runs=get('runs')
    check(part['groups']==summary and part['books']==len(cases) and (extra is not None or len(cases)==70),'scan summary')
    check(get('verified')['complete']and get('verified')['n']==part['count'],'scan run')
    cards=defaultdict(Counter)
    outcomes=defaultdict(Counter)
    registered=defaultdict(set)
    common={}
    size=0
    for entry in data_frame(z,prefix+'results.csv'):
        size+=1
        g,m,k=entry['split'],entry['method'],entry['id']
        key=g,m
        issue=k.split('/')[0]
        check(issue in cases and cases[issue]['split']==g and m in spec['methods'],k)
        check(k not in registered[key],(key,k))
        registered[key].add(k)
        group=entry['status']
        status=entry['outcome']
        outcomes[key][status]+=1
        check((group,entry['target'])==common.setdefault(k,(group,entry['target'])),k)
        positive=group=='positive'
        check(int(entry['eligible'])==positive==bool(entry['target']),k)
        placed=int(entry['copies'])>0
        check(placed==bool(int(entry['placed'])),k)
        ok=bool(int(entry['exact']))
        wrong=bool(int(entry['mismatch']))
        unsafe=bool(int(entry['unsafe']))
        check(ok==(status=='exact'),k)
        check(not ok or (entry['destination']==entry['target']and positive and int(entry['copies'])==1 and int(entry['sameplace'])==1),k)
        check(wrong==(positive and placed and not ok),k)
        check(unsafe==(not positive and placed)==(status=='unsafe'),k)
        c=cards[key]
        c['total']+=1
        c['positive']+=positive
        c['exact']+=ok
        c['unsafe']+=unsafe
        c['wrong']+=wrong
        c['held']+=positive and not placed
        c['failed']+=status=='failed'
        c['id:'+issue]+=1
        c['group:'+group]+=1
        c['placed:'+group]+=placed
        if ok:
            c['text']+=int(entry['body'])
            c['author']+=int(entry['author'])
            c['paint']+=int(entry['paint'])
            c['full']+=all(int(entry[field])for field in ('body','author','paint'))
    check(len(common)==sum(v['n']for v in cases.values()),'scan truth')
    check(len(common)*len(spec['methods'])==size==part['count'],'scan rows')
    check(set(summary)==set(spec['groups']),'scan groups')
    for g,table in summary.items():
        check(set(table)==set(spec['methods']),g)
        for method,answer in table.items():
            key=g,method
            c=cards[key]
            for name,case in cases.items():
                if case['split']==g:check(c['id:'+name]==case['n'],(key,name))
            for group,amount in answer['byKind'].items():
                check(amount==[c['group:'+group],c['placed:'+group]],(key,group))
            check(answer['outcomes']==dict(outcomes[key]),key)
            actual=runs[g][method]
            check(set(actual)=={x for x,v in cases.items()if v['split']==g},key)
            for rec in actual.values():
                c['eligibleFiles']+=1
                c['failedFiles']+=not rec['ok']
                c['changedBase']+=rec['changedBase']
                c['extra']+=rec['extras']
                c['unknown']+=rec['unidentified']
                c['export']+=rec['written']
            crosscheck(key,c,answer,'total positive exact wrong unsafe held failed full author text paint eligibleFiles failedFiles changedBase extra unknown export')
    print('scans groups, input pairs, entries',len(summary),len(cases),size)
    return size

def verify_extensions(z,report):
    # These panels reuse earlier files and add public external sources.
    # Their record count is deliberately not a count of independent marks.
    ext=report['trials']
    fileindex=ext['index']
    def raw(k):
        check(k in fileindex,('missing',k))
        name='additional/'+k
        b=z.read(name)
        check(digest(b)==report['sha256'][fileindex[k]],k)
        return b
    def table(k):return json.loads(raw(k))
    def records(k):return csv.DictReader(io.StringIO(raw(k).decode('utf8')))
    check(set('additional/'+x for x in fileindex)=={k for k in z.namelist()if k.startswith('additional/')},'additional index')
    for k in fileindex:raw(k)
    from field_checks import field_report
    check(field_report(raw,report['sha256'],fileindex,report['preview'])==ext['fields'],'reading, lecture and drawing receipts')
    if not report['preview']:check({'field48','horizon'}<=set(ext['panels']),'unseen manuscript transfer missing')
    count=0
    for label,p in ext['panels'].items():
        prefix=p['path']+'/'
        spec=table(p['plan'])
        if label=='searchable':
            receipt=table(label+'/area-update.json')
            check(receipt['original']==digest(raw(p['plan'])) and receipt['old']==spec['code']['scan_overlap.py'],label)
            if 'area'in p:check(receipt['new']==table(prefix+'area.json')['source'],label)
        if label=='repress':
            info=table(label+'/source.json')
            check(info['lock']==digest(raw(label+'/chosen.json')),label)
            check(digest(raw(label+'/source.json'))==table(label+'/ready.json')['source'],label)
            check(set(info['source'])==set(table(label+'/chosen.json')['files'])and len(info['source'])==96,label)
        if 'resumed'in p:
            receipt=table(label+'/preflight.json')
            check(receipt['plan']==digest(raw(p['plan']))and receipt['source']==spec['code']['desk.mjs'],label)
            check(set(receipt['previous'])<=set(spec['pairs'])and len(receipt['previous'])==p['resumed'],label)
            check(all(re.fullmatch(r'[a-f0-9]{64}',x)for x in [receipt['scheduler'],receipt['runner'],*receipt['previous'].values()]),label)
        proof=table(prefix+'verified.json')
        check(proof['complete'] and proof.get('plan',proof.get('seal'))==digest(raw(p['plan'])),label)
        for group,name in [('tables','tables.json'),('rows','results.csv'),('runs','runs.json')]:
            if group in proof:check(digest(raw(prefix+name))==proof[group],(label,group))
        summary=table(prefix+'tables.json')
        check(summary==p['groups'],(label,'results'))
        if p['kind']=='scan':
            if 'pairs'in spec:cases=spec['pairs']
            elif label.startswith('image'):cases=table(('proof68' if spec['lab']=='scans' else 'press')+'/ready.json')['inputs']
            else:cases=table(label+'/ready.json')['inputs']
            active={k:v for k,v in cases.items()if v['n']}
            size=validate_scans(z,dict(groups=summary,count=p['rows'],books=len(active)),('additional/'+prefix,spec,active))
            if 'area'in p:
                rec=table(prefix+'area.json')
                check(rec['proof']==digest(raw(prefix+'verified.json'))and rec['rows']==digest(raw(prefix+'area.csv')),label)
                check(rec['tables']==p['area'],label)
                keys={};sums=defaultdict(Counter)
                for row in records(prefix+'results.csv'):
                    if int(row['eligible']):keys[row['split'],row['method'],row['id']]=int(row['exact'])
                check(len(keys)==rec['n'],label)
                for t in records(prefix+'area.csv'):
                    g,m,slot=t['group'],t['method'],t['id']
                    exact=int(t['exact']);area=int(t['area50']);page=int(t['page']);iou=float(t['box_iou'])
                    check(0<=iou<=1 and exact<=area<=page<=1 and keys.pop((g,m,slot))==exact,(label,slot))
                    check((area and iou>=.4999999)or(not area and iou<=.5000001),slot)
                    sums[g,m].update(n=1,page=page,area=area,exact=exact)
                check(not keys,label)
                for g,methods in rec['tables'].items():
                    for m,result in methods.items():crosscheck((label,m),sums[g,m],result,'n page area exact')
        elif p['kind']=='technical':
            stats=defaultdict(Counter);seen=set();common={};size=0
            for t in records(prefix+'results.csv'):
                m=t['method'];key=t['id'];s=stats[m];size+=1
                check((m,key)not in seen and t['reference']==common.setdefault(key,t['reference']),label)
                seen.add((m,key));s['total']+=1
                status=t['status']
                s[status if status in ('exact','held','failed')else'wrong']+=1
                s['near']+=float(t['f1'])>=.90
                s['page']+=t['destination']==t['reference']
                for v in ['quad','body','identifier']:s[v]+=int(t[v]or 0)
            check(len(common)==5 and set(summary)==set(stats),label)
            for m,result in summary.items():
                crosscheck(m,stats[m],result,'total page near exact held failed wrong quad body identifier')
        else:
            if p['kind']=='papers':
                locks=table(prefix+'public-inputs.json')
                data={g:{'info':dict(e['info'],base='pf066' if 'earlier'in spec else 'pf098'if label=='horizon'else 'pf094'if label=='field48'else 'pf083'if label in ('extension','shelf','omission','lectures')else 'pf078'),'results':e['results']}for g,e in summary.items()}
            else:
                if p['kind']=='branch':
                    entries=table('branches/ready.json')['inputs']
                    locks={k:{'size':sum(entries[g]['kinds'].values())}for k,g in spec['pairs'].items()}
                else:
                    locks={k:{'size':v['n']}for k,v in spec['pairs'].items()}
                data={}
                for g,methods in summary.items():
                    tools={m:r for m,r in methods.items()if m!='load'}
                    first=next(iter(tools))
                    data[g]=dict(results=tools,info=dict(n=tools[first]['total'],base=first))
                    if 'load'in methods:
                        method=spec['method'];extra=methods['load'];auto=tools[method];cards=tools[method+'_cards']
                        check(auto['exact']+extra.get('exact',0)==cards['exact']and auto['miss']+extra.get('wrong',0)==cards['miss'],label)
                if p['kind']=='names':
                    for g,q in table(prefix+'runs.json').items():
                        check(p['action'][g]=={k:v for k,v in q.items()if k in ('ok','actions','auto','confirmed')},label)
            stream=io.StringIO(raw(prefix+'results.csv').decode('utf8'))
            _,_,size=validate(data,locks,stream,p['rows'])
            if 'locator'in p:
                ldir=label+'/selector/'
                check(digest(raw(ldir+'before.json'))==spec['selectorSeal'],label)
                check(digest(raw(label+('/before.json'if label in ('extension','field48','horizon')else'/inputs.json')))==spec['registered'],label)
                check(spec['books']=={k:v['lock']for k,v in locks.items()},label)
                entries=table(ldir+'final/public-inputs.json')
                check(set(entries)==set(locks)==set(table(ldir+'final/records.json')),label)
                check(all(locks[k]['size']==v['size']and locks[k]['truth']==v['reference']for k,v in entries.items()),label)
                check(table(ldir+'final/tables.json')==p['locator'],label)
                _,_,locn=validate(p['locator'],entries,io.StringIO(raw(ldir+'final/results.csv').decode('utf8')),p['locatorRows'])
                count+=locn
                if 'window'in p:
                    spot=label+'/window-audit/'
                    keys=table(spot+'labels.json');stamp=table(spot+'sealed.json')
                    checks=table(spot+'audit.json')
                    check(stamp['registered']==digest(raw(spot+'plan.json'))and stamp['items']==digest(raw(spot+'labels.json')),label)
                    check(table(spot+'plan.json')['registration']==digest(raw(p['plan'])),label)
                    check(checks['seal']==digest(raw(spot+'sealed.json')),label)
                    check(checks['sources']==[digest(raw(f+'results.csv'))for f in (prefix,ldir+'final/')],label)
                    check(Counter(x['label']for x in keys.values())==stamp['counts'],label)
                    check(p['window']==dict(counts=stamp['counts'],detail=checks['methods']),label)
                    counts=defaultdict(Counter)
                    for subpath in (prefix,ldir+'final/'):
                        for row in records(subpath+'results.csv'):
                            witness=keys[row['id']];n=counts[row['method']]
                            if witness['previous']:
                                check(witness['previous']==row['truth'],label);continue
                            check(row['unique_page']=='0',label)
                            v=row['prediction'];n['unknown']+=1;n['placed']+=bool(v)
                            if witness['window']:
                                n['supported']+=1
                                n['held' if not v else 'exact'if v==witness['window']else'other']+=1
                            elif v:n['open']+=1
                    check(set(counts)==set(checks['methods']),label)
                    for m,vals in counts.items():
                        check(all(vals[q]==n for q,n in checks['methods'][m].items()),(label,m,'window'))
                if 'books'in p:
                    counts=defaultdict(lambda:defaultdict(lambda:[0,0,0,0]))
                    for row in records(prefix+'results.csv'):
                        a=counts[row['id'].split('/')[0]][row['method']]
                        if row['unique_page']=='1':
                            a[0]+=int(row['exact']);a[1]+=int(bool(row['prediction'])and row['exact']=='0');a[2]+=1
                        else:a[3]+=bool(row['prediction'])
                    check(counts==p['books'],label)
                if 'boxes'in p:
                    root=label+'/boxes/'
                    receipt=table(root+'verified.json')
                    check(receipt['plan']==digest(raw(root+'before.json'))and table(root+'before.json')['plan']==digest(raw(p['plan'])),label)
                    check(receipt['tables']==digest(raw(root+'tables.json'))and receipt['rows']==digest(raw(root+'results.csv')),label)
                    check(table(root+'tables.json')==p['boxes'],label)
                    n=summary['reviews']['info']['n']
                    mode={'reviews':dict(results=p['boxes'],info=dict(base='zotero',n=n))}
                    _,_,nrows=validate(mode,locks,io.StringIO(raw(root+'results.csv').decode('utf8')),p['boxesRows'])
                    count+=nrows
                    tally=Counter()
                    for row in records(root+'results.csv'):
                        if row['unique_page']=='1'and row['rebuilt']in('True','1'):tally[row['method']]+=1
                    for m,values in p['boxes'].items():
                        check(values['inputKnown']==tally[m],(label,m,'import'))
                        if not m.endswith('_boxes'):
                            check(all(values[t]==summary['reviews']['results'][m][t]for t in ('total','n','exact','miss','near','unverified')),(label,m,'original'))
                if label=='references':
                    details=table(label+'/inputs.json')
                    check(digest(raw(label+'/order.json'))==details['original'],label)
                    check(digest(raw(label+'/receipts.json'))==details['copies'],label)
                    check(set(details['files'])==set(table(label+'/order.json')['papers']),label)
                    counts=Counter();t=Counter();lost=Counter()
                    for k,v in details['files'].items():
                        counts[v['state']]+=1
                        t.update(v.get('target',{}));lost.update(v.get('reject',{}))
                        check(v.get('drawn',0)==locks.get(k,{}).get('size',0),k)
                    check(counts==p['flow']['status']and t==p['flow']['target']and lost==p['flow']['reject'],label)
                    check(sum(k['links']for k in details['files'].values())==p['flow']['links']==242,label)
                if label in ('extension','field48','horizon'):
                    before=table(label+'/before.json')
                    check(before['sample']==digest(raw(label+'/chosen.json')),label)
                    raw_ids=table(label+'/chosen.json')['selected']
                    booked=75 if label=='extension'else 60 if label=='horizon'else 48
                    arm='pf083'if label=='extension'else'pf098'if label=='horizon'else'pf094'
                    if label=='field48':
                        check(before['sample']=='9092123f76c0df34b4a6cc85e230b8e76851242135faa2b624846be8f7f71f87','48 article selection')
                        check(set(raw_ids)==set(map(str,range(225,273))),label)
                        check(all(k in spec['bindings']and spec['apps'][spec['bindings'][k]]==report['sha256'][k]for k in ('pf093','pf094')),label)
                    if label=='horizon':
                        check(before['sample']=='9a0a9b4d8b91725f62037a5dae30081302e3a527a136eda5f05d555f940ae4ce','60 article selection')
                        check(set(raw_ids)==set(map(str,range(273,333))),label)
                        check(not set(raw_ids.values())&set(table('field48/chosen.json')['selected'].values()),label)
                        check(set(spec['tools'])=={'pf097','pf098','gamma','margin','margin11','zotero'},label)
                        check(all(k in spec['bindings']and spec['apps'][spec['bindings'][k]]==report['sha256'][k]for k in ('pf097','pf098')),label)
                    check(len(raw_ids)==len(set(raw_ids.values()))==booked,label)
                    check(set(before['books'])=={'ar'+i for i in raw_ids if int(i)not in before['missing']},label)
                    check(p['contrasts']==table(prefix+'contrasts.json') and digest(raw(prefix+'contrasts.json'))==proof['contrasts'],label)
                    check(p['flow']==dict(chosen=booked,missing=len(before['missing']),received=len(before['books']),active=len(locks),known=sum(v['size']for v in locks.values())),label)
                    check({k:v['receipt']for k,v in before['books'].items()if v['n']}==spec['books'],label)
                    for m,vals in p['contrasts'][arm].items():
                        stat=summary['hold']['results'].get(m)or p['locator']['hold']['results'][m]
                        check(stat['exact']==vals['both']+vals['b']and vals['n']==p['flow']['known'],label)
                        check(summary['hold']['results'][arm]['exact']==vals['both']+vals['a'],label)
                if label in ('shelf','omission','lectures'):
                    bydoc={};sub={};labels={}
                    for place in [prefix,ldir+'final/']:
                        for reading in records(place+'results.csv'):
                            m=reading['method'];key=reading['id'];book=key.split('/')[0]
                            if place==prefix:check(labels.setdefault(key,reading['subclass'])==reading['subclass'],key)
                            for acc in [bydoc.setdefault(book,{}).setdefault(m,Counter()),sub.setdefault(m,{}).setdefault(labels[key],Counter())]:
                                pos=reading['unique_page']=='1';placed=bool(reading['prediction'])
                                acc.update(known=int(pos),unknown=int(not pos),exact=int(reading['exact']=='1'),
                                    off=int(pos and placed and reading['exact']=='0'),placed=int(placed and not pos))
                    check(bydoc==p['summary']and sub==p['strata'],label)
                if label=='omission':
                    details=table(label+'/inputs.json')
                    picked=table(label+'/chosen.json')['papers']
                    check(details['original']==digest(raw(label+'/chosen.json')),label)
                    check(len(picked)==225 and len(details['files'])==57 and sum(y['n']for y in picked.values())==138,label)
                    allkinds=Counter();lost=Counter()
                    for k,v in details['files'].items():
                        check(picked[k]['n']==v['potential']and v['drawn']==locks.get(k,{}).get('size',0),k)
                        allkinds.update(v.get('types',{}));lost.update(v['reject'])
                    check(allkinds==p['flow']['counts']and lost==p['flow']['excluded'],label)
                    check(sum(allkinds[x]for x in ('missing_quote','unlinked','closed'))+sum(lost.values())==138,label)
                if label=='lectures':
                    details=table(label+'/inputs.json')
                    check(digest(raw(label+'/chosen.json'))==details['original']==table(label+'/editions.json')['registered'],label)
                    check(digest(raw(label+'/editions.json'))==details['copies'],label)
                    check(set(details['files'])==set(locks)and len(locks)==12,label)
                    counts=Counter()
                    for k,item in details['files'].items():
                        check(item['links']==item['drawn']+sum(item['reject'].values())==12,k)
                        check(item['drawn']==locks[k]['size']==sum(item['target'].values()),k)
                        counts.update(planned=12,drawn=item['drawn'],moved=item['moved'],confirmed=item['target'].get('confirmed',0))
                    check(counts==p['flow'],label)
                if label=='shelf':
                    details=table(label+'/inputs.json')
                    picked=table(label+'/chosen.json')['books']
                    check(digest(raw(label+'/chosen.json'))==details['original']==table(label+'/editions.json')['selection'],label)
                    check(digest(raw(label+'/editions.json'))==details['copies'],label)
                    check(len(details['files'])==9 and set(picked)==set(details['files'])==set(p['flow']),label)
                    for k,v in p['flow'].items():
                        rec=details['files'][k]
                        check(picked[k]['series']==v['series']and picked[k]['editions']==v['editions'],k)
                        check(all(v[x]==rec[x]for x in v if x not in ('series','editions')),k)
                        check(v['drawn']==locks.get(k,{}).get('size',0),k)
                        if v['drawn']:check(v['links']==sum(rec['reject'].values())+v['drawn'] and sum(v['target'].values())==v['drawn'],k)
                if label=='hanbook':
                    details=table(label+'/inputs.json')
                    check(digest(raw(label+'/order.json'))==details['original'],label)
                    check(digest(raw(label+'/editions.json'))==details['copies'],label)
                    check(len(details['files'])==5 and set(details['files'])==set(p['flow']),label)
                    for k,v in p['flow'].items():
                        rec=details['files'][k]
                        check(all(v[x]==rec[x]for x in v)and v['drawn']==locks[k]['size'],k)
                        check(v['links']==sum(rec['reject'].values())+v['drawn']and sum(v['target'].values())==v['drawn'],k)
        if 'later'in p:
            post=label+'/post83/'
            source=table(post+'before.json')
            second=table(post+'verified.json')
            check(source['source']==digest(raw(p['plan']))and source['books']==spec['books'],label)
            check(second['seal']==digest(raw(post+'before.json'))and second['complete'],label)
            for k,f in [('rows','results.csv'),('tables','tables.json'),('secondary','secondary.json')]:check(second[k]==digest(raw(post+f)),label)
            more=p['later'];check(more['groups']==table(post+'tables.json'),label)
            check({k:more[k] for k in ['secondary','changes']}==table(post+'secondary.json'),label)
            _,_,npost=validate(more['groups'],locks,io.StringIO(raw(post+'results.csv').decode('utf8')),more['rows'])
            count+=npost
        check(size==p['rows'],label)
        count+=size
    if ext.get('hands'):
        plan=table('facsimile/prior.json')
        check(plan['catalogue']==digest(raw('facsimile/catalogue.json')),'scan pen input')
        check(plan['registered']==digest(raw('facsimile/registered.json')),'scan pen plan')
        check(set(plan['groups'])==set(ext['hands']),'scan pen groups')
        cases=table('facsimile/catalogue.json')
        for g,details in ext['hands'].items():
            prefix='facsimile/ledger/'+g+'/'
            entries={k:t for k,t in cases.items()if t['split']==g}
            n=plan['work'][g]
            check(n==details['source']and n['marks']==sum(t['n']for t in entries.values()),g)
            check(n['strokes']==sum(t['strokes']for t in entries.values()),g)
            check(n['vertices']==sum(t['vertices']for t in entries.values()),g)
            check(table(prefix+'tables.json')==details['summary'],g)
            before=table(prefix+'verified.json')
            check(set(before)=={m+'/'+k for m in plan['tools']for k in entries},g)
            for m,rows in table(prefix+'cases.json').items():
                check(set(rows)==set(entries),(g,m))
                for name,amount in details['checks'][m].items():
                    check(sum(u['info'].get(name,0)for u in rows.values())==amount,(g,m,name))
            count+=validate_ink(z,'additional/'+prefix,details['summary'],n['marks'],n['strokes'])
    if ext['ranges']:
        prefix='extras/ranges/'
        b=table(prefix+'checked.json')
        check(digest(raw(prefix+'positions.csv'))==b['cases']and digest(raw(prefix+'tables.json'))==b['report'],prefix)
        check(table(prefix+'tables.json')==ext['ranges']and digest(raw(prefix+'registration.json'))==b['plan'],prefix)
        keys=set();sums=defaultdict(Counter)
        for t in records(prefix+'positions.csv'):
            key=t['group']+'-'+t['trial'];item=t['id']
            check((key,item)not in keys,item);keys.add((key,item))
            sums[key][t['outcome']]+=1
        check(len(keys)==b['records']and set(sums)==set(ext['ranges']),prefix)
        for k,v in ext['ranges'].items():
            check(sum(sums[k].values())==v.get('eligible',0),k)
            crosscheck(k,sums[k],v,' '.join(sums[k]))
        count+=len(keys)
    section=ext.get('stationery',{})
    if section or not report['preview']:
        head='stationery/'
        files=table(head+'inputs.json')
        spec=table(head+'prior.json')
        detail=table(head+'scores.json')
        check(spec['inputs']==digest(raw(head+'inputs.json')),head+'inputs')
        check(spec['apps']=={v:report['sha256'][v]for v in ('pf083','pf084')},head+'apps')
        check(digest(raw(head+'prior.json'))==detail['seal'],head+'seal')
        check(len(files)==28==section['docs']and not detail['missing'],head+'cases')
        check(set(files)==set(detail['rows'])==set(spec['books']),head+'locked')
        check(spec['tools']==section['methods']and len(set(spec['tools']))==11,head+'modes')
        tags=set(spec['tools'])|{'gamma_all','pf084_all','zotero_top','margin11_top'}
        sums=defaultdict(lambda:defaultdict(Counter))
        seen=Counter()
        for k,item in files.items():
            subset=item['panel']+'-'+item['mode']
            nn=item['n'];seen[subset]+=nn
            receipt=(json.dumps(item,separators=(',',':'),sort_keys=True,ensure_ascii=True)+'\n').encode('ascii')
            check(not item['personal']and not item['changed_background']and digest(receipt)==spec['books'][k],k)
            check(set(detail['rows'][k])==tags,k)
            pos=item['mode']in ('still','move')
            for name,t in detail['rows'][k].items():
                check(t['files']==1 and t['n']==nn and all(type(y)==int and y>=0 for y in t.values()),k)
                item_counts=Counter(t);sums[subset][name].update(item_counts)
                if item_counts['failed']:check(item_counts['unavailable']==nn,k);continue
                if pos:
                    check(item_counts['position']+item_counts['bad']==item_counts['drawn']and item_counts['position']+item_counts['miss']==item_counts['expected']==nn,k)
                    check(item_counts['image']<=item_counts['exact']<=item_counts['content']<=item_counts['position']and item_counts['image']<=item_counts['expectedAP'],k)
                    check(item_counts['sourceOK']<=item_counts['position'],k)
                else:check(item_counts['atRisk']==nn and item_counts['writes']==item_counts['drawn']and item_counts['withheld']==max(0,nn-item_counts['writes']),k)
        target={g+'-'+m:n for g,n in [('public',11),('bulk',300),('two',15)] for m in ('still','move','twice','gone')}
        check(dict(seen)==target,head+'assignment')
        check(set(sums)==set(section['tally'])and detail['tally']==section['tally'],head+'tables')
        for part,entries in sums.items():
            for name,values in entries.items():check(dict(values)==section['tally'][part][name],(part,name))
        check(section['records']==len(tags)*28,head+'records')
        count+=section['records']
    supplement=ext.get('supplementary',{})
    for name,expected in [('recheck85',28),('type-twins',5),('type-study',16)]:
        if name not in supplement and report['preview']:continue
        head=name+'/';part=supplement[name]
        src='stationery/'if name=='recheck85'else head
        spec=table(head+'seal.json');info=table(head+'scores.json');locked=table(src+'inputs.json')
        check(spec['study']==digest(raw(src+'inputs.json'))and spec['prior']==digest(raw('stationery/prior.json')),head+'source')
        check(spec['app']==report['sha256']['pf085']and digest(raw(head+'seal.json'))==info['seal'],head+'app')
        check(len(locked)==expected==part['docs']and not info['missing'],head+'size')
        check(set(locked)==set(info['rows'])and part['methods']==spec['tags'],head+'keys')
        tags={'pf085','pf085_all'}
        if name!='recheck85':
            tags.update(['pf084','pf084_all','gamma','gamma_all','cloner','fixed','maforn','align',
                         'exactmap','photocopy','zotero','zotero_top','margin11','margin11_top'])
        if name=='type-twins':tags.add('pf083')
        methods={k for k in tags if not k.endswith(('_all','_top'))}
        check(set(spec['tags'])==methods and len(spec['tags'])==len(methods),head+'methods')
        sums=defaultdict(lambda:defaultdict(Counter));seen=Counter()
        for k,v in locked.items():
            nn=v['n'];group=v['panel']+'-'+v['mode'];seen[group]+=nn
            check(not v['personal']and not v['changed_background']and set(info['rows'][k])==tags,k)
            if name=='type-twins':
                old=table('stationery/inputs.json')[k]
                head0=table('stationery/prior.json')['books'][k]
                check(v['parent']==head0 and v['input_sha256'][0]==old['input_sha256'][0],k)
                check(v['layout']==old['layout']==[None,0,0]and v['input_sha256'][1]!=old['input_sha256'][1],k)
            for tag,t in info['rows'][k].items():
                check(t['files']==1 and t['n']==nn and all(type(y)==int and y>=0 for y in t.values()),k)
                item_counts=Counter(t);sums[group][tag].update(item_counts)
                if item_counts['failed']:check(item_counts['unavailable']==nn,k);continue
                if v['mode']in ('still','move'):
                    check(item_counts['position']+item_counts['bad']==item_counts['drawn']and item_counts['position']+item_counts['miss']==item_counts['expected']==nn,k)
                    check(item_counts['image']<=item_counts['exact']<=item_counts['content']<=item_counts['position']and item_counts['image']<=item_counts['expectedAP'],k)
                    check(item_counts['sourceOK']<=item_counts['position'],k)
                else:check(item_counts['atRisk']==nn and item_counts['writes']==item_counts['drawn']and item_counts['withheld']==max(0,nn-item_counts['writes']),k)
        totals={'public':11,'bulk':300,'two':15}if name=='recheck85'else{'zh':96,'ja':96,'ko':96,'other':96}
        by_mode={g+'-'+m:n for g,n in totals.items()for m in ('still','move','twice','gone')}
        check(dict(seen)==({'public-twice':11}if name=='type-twins'else by_mode),head+'support')
        check(info['tally']==part['tally']and set(sums)==set(info['tally']),head+'sum')
        for g,c in sums.items():
            check({tag:dict(v)for tag,v in c.items()}==part['tally'][g],(head,g))
        check(part['records']==expected*len(tags),head+'count')
        count+=part['records']
    from shelf_checks import conflicting,repeats
    if not report['preview']:check(all('view88-'+f in ext['panels']for f in ['lectures','extension','omission']),'UI recent')
    if not report['preview']:check(all('view83-'+f in ext['panels']for f in ['repress','references','shelf']),'UI coverage')
    for name,p in ext['panels'].items():
        if name.startswith(('view83-','view88-')):
            spec=table(p['plan'])
            source=spec['source']
            check(spec['app']==report['sha256']['app0'+name[4:6]]and name[7:]==source,name)
            lock='before.json'if source=='repress'else'registration.json'
            if source in ext['panels']:check(spec['parent']==digest(raw(source+'/'+lock)),name)
        if 'window'in p:
            check(p['disputed']==conflicting(raw,name,'later'in p),name)
        if name=='shelf':
            check(repeats(raw,report['sha256'])==p['retest'],name)
            count+=92*4
    if ext.get('printed')or not report['preview']:
        from plate_numbers import metrics
        record=table('posted/scores.json')
        head=table('posted/arch.json')
        check(record['trial']==digest(raw('posted/arch.json')),'reading proposal lock')
        check(head['plan']==digest(raw('posted/second.json'))and head['code']==record['code'],'reading code')
        check(record['citations']==digest(raw('posted/plan.json'))==table('posted/second.json')['source'],'citations')
        check({t['id']for t in table('posted/plan.json')['files']}==set(record['files']),'reading sample')
        check(head['reader']==record['qa']==report['sha256']['pf086'],'reading app')
        check(head['release']==record['release']==report['sha256']['app086'],'reading HTML')
        check(record['calculator']==digest(z.read('plate_numbers.py')),'calculator')
        check(ext['printed']==metrics(record),'reading numbers')
        check(table('posted/verified.json')==dict(source=digest(raw('posted/scores.json')),**ext['printed']),'reading summary')
        from readback_checks import reviews
        parts=[k for k in ['after88','flip88','check-view89','repeat90-direct','repeat90-reverse','repeat90-mixed'] if 'posted/'+k+'.json'in fileindex]
        if not report['preview']:check(len(parts)==6,'follow-ups missing')
        check(reviews(raw,report['sha256'],parts)==ext['rechecks'],'repeated paper reads')
        print('Separate visual test, source PDFs',ext['printed']['counts']['all']['books'],'reruns',len(ext['rechecks']))
    print('Additional ledgers, paired entries',len(ext['panels']),count)
    return count

def audit(file,preview=False):
    with zipfile.ZipFile(file) as data:
        names=set(data.namelist())
        check(len(names)==len(data.namelist()),'duplicate entries')
        check(all(re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9._/-]*',k)and'..'not in k for k in names),'member names')
        check(sum(x.file_size for x in data.infolist())<250_000_000,'size')
        def item(path):return json.loads(data.read(path))
        book=item("review05.json")
        check(book["preview"]==preview and book["version"]=='0.5.8','release')
        manifest=book['sha256']
        collection=item("collection.json")
        check(set(collection['sha256'])==names-{'collection.json'},'archive index')
        for k,value in collection['sha256'].items():
            check(digest(data.read(k))==value,k)
            if k in collection['report']:check(value==manifest[collection['report'][k]],k+' report hash')
        count=0
        def verify(folder,table,amount=None):
            nonlocal count
            locks=item(folder+'public-inputs.json')
            text=io.StringIO(data.read(folder+'results.csv').decode('utf-8-sig'))
            counts=validate(table,locks,text,amount)
            print(folder or "primary", "groups, input pairs, entries",*counts)
            count+=counts[2]
        verify('',book['experiments'],book['records'])
        for folder,key in [('gcc/','gcc'),('candidate-059/','candidate'),('readers/','readers'),('reserve/','reserve')]:
            if preview and key not in book['supplement']:continue
            other=book['supplement'][key]
            verify(folder,other['groups'],other['rows'])
        for g, values in book['supplement']['candidate']['groups'].items():
            for m, result in values['results'].items():
                if m.startswith('pf058'):
                    check({k:v for k,v in result.items() if k!='comparison'}=={k:v for k,v in book['experiments'][g]['results'][m].items()if k!='comparison'},(g,m))
        check(item("confirm-addendum.json")["original"]==manifest["before"],"pre-run seals")
        extra=book['extensions']
        for key in ('readers','reserve'):
            for k in ('variants','selector'):
                if preview and not extra[key][k]:continue
                entry=extra[key][k]
                verify(key+'/'+k+'/',entry['groups'],entry['count'])
            for split in ('cleanfront','cleandup'):
                p=key+'/'+split+'/'
                if preview and p+'results.csv'not in names:continue
                count+=validate_objects(data,p,book['publicReview'][key]['native'][split])
            for split,layer in extra[key].get('longer',{}).items():
                prefix=key+'/extra-time/'+split+'-'
                plan=item(prefix+'before.json')
                metric=item(prefix+'scores.json')
                check(plan['declared']==360 and plan['extended']==1500,prefix)
                check(layer['results']==metric['results'],prefix)
                check(set(plan['rerun'])=={k for k,v in plan['series'].items()if v['error']=='TimeoutExpired'and not v['ok']},prefix)
                locks=item(key+'/public-inputs.json')
                table={split:dict(info={'base':'extended','n':layer['results']['extended']['total']},results=layer['results'])}
                src=io.StringIO(data.read(prefix+'rows.csv').decode('utf-8-sig'))
                count+=validate(table,{k:locks[k]for k in plan['series']},src,None)[2]
            for t,totals in book['publicReview'][key].get('raw',{}).items():
                record=item(key+'/authentic/results.json')[t]
                for f in ['n','provided','geometry','strict','lf']:
                    check(totals[f]==sum(row[f]for row in record['cases'].values()),(key,t,f))
        for s in ('inkfront','inkstress'):
            table=extra[s]['methods']
            for part in ('extension','ledger','latest'):
                p='ink/'+s+'/'+part+'/'
                if preview and p+'tables.json'not in names:continue
                section=item(p+'tables.json')
                check(all(table[k]==v for k,v in section.items()),p)
                count+=validate_ink(data,p,section)
        if extra.get('repeat'):
            repeat=item('retest/capacity-results.json')
            check(repeat==extra['repeat']['tools'],'capacity')
            for k,d in item('retest/verified.json')['rows'].items():
                p='retest/'+k+'.json'
                check(digest(data.read(p))==d,p)
                results=item(p)
                check(len({q['id']for q in results})==len(results)==400,p)
                for category in ('exact','defer'):
                    check(sum(q['outcome']==category for q in results)==repeat[k][category],(p,category))
                check(sum(q['outcome']not in ('defer','unverified_no_placement')for q in results)==repeat[k]['provided'],p)
                count+=len(results)
        for key,folder in [('papers','follow-up/'),('last','last/')]:
            if preview and not extra[key]:continue
            fresh=extra[key]
            tab=json.loads(json.dumps(fresh['groups']))
            plan=item(folder+'registration.json')
            check(plan['registered']==digest(data.read(folder+'before.json')),folder)
            check(set(plan['books'])==set(item(folder+'public-inputs.json')),folder)
            for method in plan['selection']:
                del tab['hold']['results'][method]
            verify(folder,tab,fresh['count'])
            verify(folder+'selector/',item(folder+'selector/tables.json'),fresh['selectorRows'])
        if extra['assist']or not preview:
            p='last/assisted/'
            measure=item(p+'receipt.json')
            check(measure['stats']==extra['assist']and set(measure['stats'])=={'pf066','gamma'},'assisted scores')
            check(measure['study']==digest(data.read(p+'study.json')),'assisted plan')
            check(measure['measure']==digest(data.read(p+'corrections.csv')),'assisted entries')
            cards=defaultdict(Counter)
            seen=defaultdict(set)
            for row in data_frame(data,p+'corrections.csv'):
                m=row['method'];key=row['id']
                check(key not in seen[m],(m,key))
                seen[m].add(key)
                c=cards[m]
                c['total']+=1
                c['flagged']+=int(row['inspect'])
                c['fix']+=int(row['replace'])
                c['flagged_fix']+=int(row['replace'])*int(row['inspect'])
                c['automatic']+=int(row['automatic'])
                for mode in ('flagged','all'):
                    check(row[mode]in {'exact','off','missing'},(key,mode))
                    c[mode+'_'+row[mode]]+=1
                count+=1
            check(set(cards)=={'pf066','gamma'}and seen['pf066']==seen['gamma'],'paired IDs')
            for name,t in measure['stats'].items():
                crosscheck(name,cards[name],t,'total flagged flagged_fix fix flagged_exact flagged_off flagged_missing all_exact all_off all_missing')
                if extra['last']:
                    rows=extra['last']['groups']['hold']['results']
                    key='gamma_plain'if name=='gamma'else name
                    check(cards[name]['automatic']==rows[key]['exact']and cards[name]['fix']==rows[name+'_all']['n']-rows[name+'_all']['exact'],name)
        if not preview:check(set(extra['strict'])=={'papers','last','readers','reserve'},'profile groups')
        for code,stats in extra['strict'].items():
            p='strict/'+code+'/'
            tab=item(p+'tables.json')
            check(tab==stats['groups'],p)
            plan=item(p+'before.json')
            check(plan['settings']==dict(relocateMinMatch=100,relocateExactChars=60),p)
            check(digest(data.read(p+'before.json'))==item(p+'verified.json')['registered'],p)
            check(set(plan['inputs'])==set(item(p+'public-inputs.json')),p)
            ref={'papers':'follow-up/','last':'last/','readers':'readers/variants/','reserve':'reserve/variants/'}[code]
            if ref+'public-inputs.json'in names:
                original=item(ref+'public-inputs.json')
                check(all(all(original[k][field]==v[field]for field in ('source','target','truth','size'))for k,v in item(p+'public-inputs.json').items()),p)
            for record in tab.values():
                check(set(record['results'])=={'strict','strict_plain','strict_all'},p)
                record['info']['base']='strict'
            verify(p,tab,stats['count'])
        if extra['scans'] or not preview:count+=validate_scans(data,extra['scans'])
        if 'audit' in book['publicReview']:
            count+=validate_sample(data,book['publicReview']['audit'])
        count+=verify_extensions(data,book)
        print("Verified public input fingerprints, ledger totals and shared-case counts.",count,"rows including repeated configurations.")
if __name__=='__main__':
    args=[v for v in sys.argv[1:]if v!='--preview']
    audit(Path(args[0])if args else Path('dist/PageFerry-data.zip'),'--preview'in sys.argv)
