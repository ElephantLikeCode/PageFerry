"""Paired regression of Proof on earlier inputs with immutable references.
No comparison tool is rerun or reconfigured. Read back both PDFs with
the original external scorer. Keep all failures, including on controls."""
from pathlib import Path
import sys,os,collections,json,hashlib,gc,subprocess,fitz
import run,grade
from run import sha,read,HERE
root=HERE/'folio-check'
assert root==run.DATA==grade.DATA and not root.is_symlink()
app=HERE/'Counter.html'
candidate='pfcounter'
def put(path,v):
    b=v if isinstance(v,bytes)else(json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(',',':'))+'\n').encode()
    assert path.resolve().is_relative_to(root)and not path.is_symlink()
    path.parent.mkdir(exist_ok=True,parents=True)
    if not path.exists():
        with path.open('xb')as h:h.write(b)
    assert path.read_bytes()==b
    return sha(path)
def identified(name,k):
    group='reserve' if name=='role_rechecks'else name
    p=HERE/group/'pairs'/k
    assert p.resolve()==p and p.parent.parent.parent==HERE
    return p
def register():
    registry={}
    for origin in ('proof-external','proof-text'):
        z=HERE/origin
        table=read(z/'roster.json')['entries']
        for key,item in table.items():
            prior=z/'outputs/pfproof'/key/'run.json'
            if not prior.exists() or not read(prior)['ok']:continue
            pos=read(prior.parent/'positions.json')
            count=sum(1 for a in pos if a['reason']=='scope'and a['risks']==['scope']and len(a['opts'])==1 and a['opts'][0].get('exact')and a['old']!=a['opts'][0]['page'])
            if not count:continue
            assert key not in registry and len(pos)==item['n']
            assert sha(prior.parent/'positions.json')==read(prior)['out']['positions.json']
            registry[key]=dict(item,origin=origin,prior=sha(prior),before=count)
    manifest=dict(entries=registry,code=sha(Path(__file__)),app=sha(app),rule=sha(HERE/'counter.js'),engine=sha(HERE/'grade.py'))
    lock=put(root/'roster.json',manifest)
    print('pinned',len(registry),sum(x['before']for x in registry.values()),sum(x['n']for x in registry.values()),lock,flush=True)
    return registry,lock
def open_pair(db,k):
    a=db[k];d=identified(a['dataset'],k)
    assert sha(d/'lock.json')==a['signature']and sha(d/'truth.json')==a['reference']
    pdf=[d/'old.pdf',d/'new.pdf']
    assert all(p.resolve()==p for p in pdf) and [sha(p)for p in pdf]==a['inputs']
    return d,pdf,a['inputs']
def available(g,limit=''):
    assert g=='folio-check' and limit in db
    yield open_pair(db,limit)
def readback(k):
    d,pdf,sig=open_pair(db,k);entry=db[k]
    assert sha(HERE/entry['origin']/'outputs'/'pfproof'/k/'run.json')==entry['prior']
    details={}
    for method,folder in [('pfproof',HERE/entry['origin']),(candidate,root)]:
        grade.DATA=folder
        with fitz.open(pdf[1])as new:
            result=grade.grade_one(d,method,new,{})
        assert len(result['rows'])==3*entry['n']
        details[method]=dict(state=result['state'],issues=result['issues'],rows={(x['id'].split('/')[1],x['method'][len(method):]):x for x in result['rows']})
        gc.collect();fitz.TOOLS.store_shrink(90)
    first,now=details.values()
    assert first['rows'].keys()==now['rows'].keys()
    assert len(first['rows'])==entry['n']*3
    selected=[]
    for (idx,mode),a in sorted(first['rows'].items()):
        b=now['rows'][idx,mode]
        assert a['truth']==b['truth']and a['positive']==b['positive']and a['kind']==b['kind']and a['literal']==b['literal']
        def brief(t):
            return [t['pred'],t['result'],int(t['body']and t['n']==1)]
        selected.append([idx,mode,a['truth'],a['kind'],int(a['literal']),brief(a),brief(b)])
    for q in details.values():del q['rows']
    session=root/'outputs'/candidate/k/'run.json'
    return dict(plan=lock,results=details,rows=selected,session=sha(session),status=read(session)['ok'])
def run_check(groups):
    assert groups<=set(expected)
    os.environ['PF_TEST']=str(app)
    run.available=available
    for k,v in sorted(db.items(),key=lambda a:(a[0]not in ('zh11','zh13','hr08'),a[0])):
        if v['dataset']not in groups:continue
        rec=root/'outputs'/candidate/k/'run.json'
        labeled=root/'observed'/(k+'.json')
        if labeled.exists():
            assert read(labeled)['session']==sha(rec)and read(labeled)['plan']==lock
            continue
        subprocess.run([sys.executable,HERE/'ramcheck.py','3790','28200'],check=True,stdout=subprocess.DEVNULL)
        if not rec.exists():run.run([candidate],'folio-check',k)
        assert not read(rec)['ok']or read(rec)['qa']==sha(app)
        a=readback(k)
        put(labeled,a)
        print('checked',k,a['status'],sum(x[-1]!=x[-2]for x in a['rows']),flush=True)
def pack():
    scores={};stats=collections.Counter()
    for k,v in db.items():
        f=root/'outputs'/candidate/k/'run.json'
        x=scores[k]=read(root/'observed'/(k+'.json'))
        assert x['session']==sha(f)and x['plan']==lock and read(f)['input_sha256']==v['inputs']
        assert all(sha(f.parent/t)==y for t,y in read(f)['out'].items())
        for row in x['rows']:
            if row[-1]!=row[-2]:stats[v['group'],row[1]]+=1
    print('verified',put(root/'verified.json',dict(table=scores,plan=lock)),stats)
if __name__=='__main__':
    db,lock=register()
    expected=set(v['dataset']for v in db.values())
    if sys.argv[1]=='run':run_check(set(sys.argv[2:]or expected));pack()
    if sys.argv[1]=='finish':pack()
