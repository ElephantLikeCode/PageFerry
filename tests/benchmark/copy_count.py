"""Two independent readbacks of exported native marks. Output contains counts only."""
from copy_runner import *
from collections import defaultdict,Counter
def identity(case,a,b):
    if case['n']==0:
        assert not scan(a)and not scan(b)
        return None
    truth=Key(a,b,case)
    s=truth.stat
    if case['mode']in controls:
        ref=read(base/'controls'/case['source']/'ready.json')['controls'][case['mode']]
        assert s['known']==ref['keep']and s['drop']==ref['drop']and s['double']==ref['double']and not s['unknown']
    return truth
def add(scope,method,j,k,folder,rec,q,truth):
    labels=[('raw.pdf',method)]
    if method in packs:labels.append(('suggested.pdf',method+'_all'))
    checks={}
    for output,name in labels:
        pdf=folder/output
        doc=None
        error=''
        if pdf.exists():
            try:
                doc=fitz.open(pdf)
                assert not doc.needs_pass
            except Exception as e:error=type(e).__name__;doc=None
        if truth:
            result=truth.results(doc)
        elif doc:
            result=dict(written=True,provided=len(scan(doc)),pages=len(doc),sourcePages=len(q),integrity=structure(q,doc))
        else:result=dict(written=False,provided=0)
        if doc:doc.close()
        result.update(file=rec['files'].get(output),status=rec['status'],method=method,seconds=rec['seconds'],
            badFile=error,run=signature(folder/'run.json'))
        if result['provided']and scope=='ordinary':print('unexpected',name,k,result['provided'],flush=True)
        checks[name]=result
    return checks
def readback(scope,k,j,partial):
    root=base/scope
    jobs=[]
    for label in j['tools']:
        dst=root/'outputs'/label/k
        if (dst/'run.json').exists():jobs.append((label,dst,check(dst,j,label)))
        elif not partial:raise RuntimeError('waiting '+k+' '+label)
    if not jobs:return None
    target=root/'scored'/k
    target.mkdir(exist_ok=True,parents=True)
    ready=all((target/(method+'.json')).is_file()for method,_,_ in jobs)
    code=signature(Path(__file__))
    if not ready:
        subprocess.run([sys.executable,here/'ramcheck.py','3180','39100'],check=True,stdout=subprocess.DEVNULL)
        src,dst=pair(j)
        with fitz.open(src)as a,fitz.open(dst)as b:
            truth=identity(j,a,b)
            save(target/'case.json',dict(inputs=j['inputs'],truth=truth.stat if truth else None))
            for label,folder,record in jobs:
                name=target/(label+'.json')
                if name.exists():continue
                c=add(scope,label,j,k,folder,record,b,truth)
                save(name,dict(method=label,code=code,checks=c,case=signature(target/'case.json')))
                gc.collect();fitz.TOOLS.store_shrink(90)
                print(k,label,*[[x['provided'],sum(x.get('accept',{}).values()),sum(x.get('copied',{}).values()),x.get('other',0)]for x in c.values()],flush=True)
    stuff=read(target/'case.json')
    assert stuff['inputs']==j['inputs']
    details={}
    for label,folder,record in jobs:
        data=read(target/(label+'.json'))
        assert data['case']==signature(target/'case.json')and data['code']==code and data['method']==label
        for name,z in data['checks'].items():
            assert z['run']==signature(folder/'run.json')
            assert name not in details
            details[name]=z
    return dict(mode=j['mode'],inspect=j['inspect'],source=j['source'],n=j['n'],truth=stuff['truth'],rows=details)
def brief(items):
    result=defaultdict(lambda:defaultdict(Counter))
    for k,s in items.items():
        z=s['truth']
        for label,v in s['rows'].items():
            counter=result[s['mode']][label]
            counter.update(inputs=1,marks=s['n'],outputs=int(v['written']),provided=v['provided'],failed=int(v['status']!='ok'or bool(v['badFile'])),
                body=int(bool(v.get('restored')if z else v.get('integrity'))),raster=int(bool(v['integrity'])))
            if z:
                counter.update(unpaired=v['other'],appearance=z['appearance'])
                for item,fields in ((z,['known','double','drop','unknown','added']),(v,['strict','lf','geometry','visible','glyph','accept','copied'])):
                    for stat in fields:counter[stat]+=sum(item[stat].values())
    return {k:{label:dict(c)for label,c in q.items()}for k,q in result.items()}
def collect(scope,state):
    assert state in ('finish','partial')
    spec=ready(scope)
    root=base/scope
    items={}
    for k,j in spec.items():
        row=readback(scope,k,j,state=='partial')
        if row:items[k]=row
    result=brief(items)
    stamp=dict(before=signature(root/'registered.json'),judge=signature(Path(__file__)),summary=result,items=items)
    if state=='finish':
        assert set(items)==set(spec)
        save(root/'results.json',stamp)
        print(scope,'finished',len(items),signature(root/'results.json'))
    else:
        file=root/'partial.json'
        assert not file.is_symlink()
        file.write_text(json.dumps(stamp,separators=(',',':')),encoding='utf8')
        print(scope,'partial',len(items),signature(file))
if __name__=='__main__':collect(*sys.argv[1:])
