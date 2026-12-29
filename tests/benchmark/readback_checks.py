"""Recount confirmed drawing transfers. A proposed page is not an export."""
from collections import Counter
import re,hashlib,json
def h(b):return hashlib.sha256(b).hexdigest()
def read(data):return json.loads(data)
def require(ok,label):
    if not ok:raise ValueError('Reading study '+str(label))
def digest(s):return isinstance(s,str)and re.fullmatch('[0-9a-f]{64}',s)
def reviews(raw,hashes,keys):
    source=read(raw('posted/scores.json'))
    jobs={}
    full={'after88','flip88','check-view89','repeat90-direct','repeat90-reverse','repeat90-mixed'}
    require(set(keys)<=full,'unknown data')
    def check_item(key,stat,m,version):
        first=source['files'][key]
        require(first['group']==stat['phase'],key)
        before=first['runs'][m]
        require(len(before['rows'])==len(stat['rows']),key)
        require(digest(stat['receipt'])and digest(stat['graded']),key)
        printed=stat['output']is not None
        require(not printed or digest(stat['output'])and stat['outcome']=='ok',key)
        require(stat['outcome']in ('ok','refused','timeout','noResult')and stat['ms']>=0,key)
        counts=Counter()
        extra=Counter(books=1,files=int(printed),held=int(not printed and stat['outcome']=='ok'),
                    failed=int(stat['outcome']!='ok'),preserved=int(bool(stat.get('unchanged'))),stamps=int(bool(stat.get('stamps'))))
        for old,v in zip(before['rows'],stat['rows']):
            require(all(type(x)==bool for x in v.values()),key)
            require(v['old']==old['claim']and v['written']==(printed and v['offered']),key)
            known=bool(old['status']=='measured'and old['same']and old['anchors']>=.98 and old['mae']<=.65 and old['bad']<=.005 and old['local']<=3.0)
            require(known==v['known'],key)
            require(not v['owner']or v['written'],key)
            require(not v['aligned']or v['owner']and known,key)
            require(not v['strict']or v['aligned']and v['inner']and v['loose'],key)
            require(not(v['inner']or v['loose'])or v['aligned'],key)
            counts.update(proxy=1,known=int(known),offered=int(v['offered']),written=int(v['written']),
                    knownWritten=int(v['written']and known),aligned=int(v['aligned']),strict=int(v['strict']),
                    inside=int(v['inner']),unknown=int(v['written']and not known))
            extra.update(misplaced=int(v['written']and known and not v['owner']),lenient=int(v['loose']),
                         changeClaim=int(v['old']!=v['offered']))
        require(all(stat['total'][k]==n for k,n in counts.items()),key)
        if not stat['rows']:require(not stat['total']and not printed,key)
        require(extra['changeClaim']<=stat['total'].get('changed',0)<=len(stat['rows']),key)
        counts['changed']=stat['total'].get('changed',0)
        counts.update(extra)
        return counts
    def control(key,stat,init):
        require(stat['outcome']in ('ok','refused','timeout','noResult')and stat['ms']>=0,key)
        printed=stat['output']is not None
        require(not printed or digest(stat['output'])and stat['outcome']=='ok',key)
        require(digest(stat['receipt'])and stat['phase']==source['files'][key]['group'],key)
        require(len(stat['rows'])==len(init['rows'])and stat['other']>=0,key)
        c=Counter(books=1,files=int(printed),other=stat['other'],failed=int(stat['outcome']!='ok'))
        for row,before in zip(stat['rows'],init['rows']):
            t=row['kind']
            require(t==before['status']and t in ('gone','double','number','marked'),key)
            require(row['old']==before['claim']and type(row['offered'])==bool,key)
            require(row['written']==(printed and row['offered']),key)
            c.update(proxy=1,offered=int(row['offered']),written=int(row['written']))
            c.update({t:1,t+'Offered':int(row['offered']),t+'Written':int(row['written'])})
        return c
    for slug in keys:
        prefix='posted/'+slug
        spec=read(raw(prefix+'.json'));scores=read(raw(prefix+'-scores.json'))
        require(spec['study']==source['trial']and scores['lock']==h(raw(prefix+'.json')),slug)
        require(set(spec['jobs'])==set(scores['results']),slug)
        for name,job in spec['jobs'].items():
            group=scores['results'][name]
            require(len(job['pairs'])==len(group)and set(job['pairs'])==set(group),name)
            kind=job.get('kind','reverse'if slug=='flip88'else'direct')
            tag='app0'if job['ui']else'pf0'
            version=int(re.search(r'(\d\d)',name)[0])
            require(job['version']==hashes[tag+str(version)],name)
            if job['ui']:
                expected={'n012','n108'}if slug=='repeat90-reverse'else{'n012'if kind=='reverse'else'n109'}
                require(set(group)==expected,name)
            else:require(set(group)=={k for k,v in source['files'].items()if v['runs'][kind]},name)
            stats={x:Counter()for x in ('design','validation')}
            for key,row in group.items():
                init=source['files'][key]['runs'][kind]
                require(init['proof']==spec['original'][key]and init['inputs']==spec['files'][key],key)
                stats[row['phase']].update(control(key,row,init)if kind=='mixed'else check_item(key,row,kind,version))
            jobs[name]=dict(method=job['version'],revision=version,interface=job['ui'],kind=kind,
                            **{k:dict(v) for k,v in stats.items()})
    return jobs
