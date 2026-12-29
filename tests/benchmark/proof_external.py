"""Paired regression of Proof on earlier inputs with immutable references.
No comparison tool is rerun or reconfigured. Read back both PDFs with
the original external scorer. Keep all failures, including on controls."""
from pathlib import Path
import sys,os,collections,json,hashlib,gc,subprocess,fitz
import run,grade
from run import sha,read,HERE
root=HERE/'proof-external'
assert root==run.DATA==grade.DATA and not root.is_symlink()
app=Path('qa/PageFerry-Proof.html').resolve()
candidate='pfproof'
previous=HERE/'world-follow'
assert sha(previous/'selection.json')=='1cd96a43cb5cf909c8e3f6f66579ef43b391ccf4765292245bf8bf028fbc110a'
roster=read(previous/'registration.json')
expected={'world-follow':(len(roster['books']),sum(read(previous/'pairs'/t/'lock.json')['n']for t in roster['books']))}
def put(path,v):
    b=v if isinstance(v,bytes)else(json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(',',':'))+'\n').encode()
    assert path.resolve().is_relative_to(root)and not path.is_symlink()
    path.parent.mkdir(exist_ok=True,parents=True)
    if not path.exists():
        with path.open('xb')as h:h.write(b)
    assert path.read_bytes()==b
    return sha(path)
def cohort(source):
    assert source in expected
    data=HERE/source
    if source=='role_rechecks':
        f=data/'before.json'
        start=read(f)['all']
        d=HERE/'reserve/pairs'
    else:
        f=data/'registration.json'
        start=read(f)['books']
        d=data/'pairs'
    return f,start,d
def identified(source,k):
    f,items,d=cohort(source)
    assert k in items
    z=d/k
    assert z.resolve()==z and z.parent==d
    return z
def register():
    assert sha(app)=='44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8'
    assert sha(Path("dist/PageFerry-Proof.html"))=="19902ef5514ac29625e080aa474df152d08d10271e561e008a0d9be6c4f2375e"
    items={}
    prior={}
    for mode,(count,n)in expected.items():
        f,start,d=cohort(mode)
        prior[mode]=sha(f)
        assert len(start)==count
        total=0
        for k,v in sorted(start.items()):
            assert k not in items
            p=identified(mode,k)
            a=p/'lock.json'
            old=HERE/mode/'outputs'/'pfletters'/k/'run.json'
            g=read(a)
            assert g['personal']is False and g['n']>0
            if mode=='role_rechecks':
                assert v['pdf']==g['input_sha256']and v['reference']==g['gold'] and v['signature']==sha(a)
                group=v['trial']
            else:
                assert sha(a)==v
                group=mode
            assert sha(p/'truth.json')==g['gold']and read(old)['input_sha256']==g['input_sha256']
            assert not read(old)['ok'] or read(old)['qa']=='50b720eb6c3f7aef528d48f7ce8f2168147e91ca7bfc86ff024c9f31b8bf1e5e'
            total+=g['n']
            items[k]=dict(dataset=mode,group=group,signature=sha(a),reference=g['gold'],inputs=g['input_sha256'],prior=sha(old),n=g['n'])
        assert total==n,(mode,total)
    manifest=dict(entries=items,registrations=prior,app=sha(app),public=sha(Path('dist/PageFerry-Proof.html')),
        code={x:sha(HERE/x)for x in ('grade.py','run.py','gold.py','match.mjs','proof_external.py','proof-external.md')})
    path=root/'roster.json'
    if not path.exists():assert not list(root.glob('outputs/*/*/run.json'))
    sig=put(path,manifest)
    print('pinned',len(items),sum(v['n']for v in items.values()),sig,flush=True)
    return items,sig
def open_pair(db,k):
    a=db[k];d=identified(a['dataset'],k)
    assert sha(d/'lock.json')==a['signature']and sha(d/'truth.json')==a['reference']
    pdf=[d/'old.pdf',d/'new.pdf']
    assert all(p.resolve()==p for p in pdf) and [sha(p)for p in pdf]==a['inputs']
    return d,pdf,a['inputs']
def available(g,limit=''):
    assert g=='proof-external' and limit in db
    yield open_pair(db,limit)
def readback(k):
    d,pdf,sig=open_pair(db,k);entry=db[k]
    assert sha(HERE/entry['dataset']/'outputs'/'pfletters'/k/'run.json')==entry['prior']
    details={}
    for method,folder in [('pfletters',HERE/entry['dataset']),(candidate,root)]:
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
    for k,v in db.items():
        if v['dataset']not in groups:continue
        rec=root/'outputs'/candidate/k/'run.json'
        labeled=root/'observed'/(k+'.json')
        if labeled.exists():
            assert read(labeled)['session']==sha(rec)and read(labeled)['plan']==lock
            continue
        subprocess.run([sys.executable,HERE/'ramcheck.py','3790','28200'],check=True,stdout=subprocess.DEVNULL)
        if not rec.exists():run.run([candidate],'proof-external',k)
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
    if sys.argv[1]=='run':run_check(set(sys.argv[2:]or expected))
    if sys.argv[1]=='finish':pack()
