"""Targeted regression only for the new Pages app. Preserve each previous
measurement in its original location. No competitor re-execution, private
input or new ground truth. Only the new candidate reads the PDF again.
"""
from pathlib import Path
import os,sys,hashlib,json,collections,gc,subprocess,fitz
import run,grade
from run import HERE,read,sha
root=HERE/'pages-sample'
assert root==run.DATA==grade.DATA and root.resolve()==root
app=Path('qa/PageFerry-Pages.html').resolve()
public=Path('dist/PageFerry-Pages.html').resolve()
assert sha(app)=='c87e33f6b2cccb3770ff28097095ce28f50254f67db7245a6db772c1fdeb7d38'
assert sha(public)=='03522ea6ed20fd1e1e777d81e5736466892f126e7f304e6df9fc3fd01e8335e2'
wanted={'world-follow':(15,44),'world-supplement':(7,106),'world-reprints':(11,176),'guides-cn':(13,2175),'proceedings':(32,1875),'bind40':(40,941)}
def save(path,x):
    assert path.resolve().is_relative_to(root)
    b=json.dumps(x,ensure_ascii=True,separators=(',',':'),sort_keys=True).encode('ascii')
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists():
        with path.open('xb')as f:f.write(b)
    assert path.read_bytes()==b
    return sha(path)
def register():
    refs={};index={};records={}
    for host in ['proof-external','proof-text']:
        parent=HERE/host
        code=sha(parent/'roster.json');hash0=sha(parent/'verified.json')
        refs[host]=[code,hash0]
        initial=read(parent/'roster.json')
        verification=read(parent/'verified.json')
        assert code==verification['plan']
        for k,m in initial['entries'].items():
            if m['dataset']not in wanted:continue
            assert k not in index and m['dataset']==m['group']
            records[k]=verification['table'][k]['rows']
            index[k]=dict(n=m['n'],signature=m['signature'],sample=m['dataset'],parent=host,inputs=m['inputs'],truth=m['reference'])
    for tag,(n,t)in wanted.items():
        subset=[v for v in index.values()if v['sample']==tag]
        assert len(subset)==n and sum(s['n']for s in subset)==t
    f=root/'before.json'
    assert f.exists()or not list(root.glob('outputs/*/*/run.json'))
    plan=dict(cases=index,ref=refs,app=sha(app),public=sha(public),
       tools={k:sha(HERE/k)for k in ('pages_check.py','run.py','grade.py','gold.py','match.mjs')})
    print('regression',len(index),sum(m['n']for m in index.values()),save(f,plan),flush=True)
    return index,records,sha(f)
def available(split,limit=None):
    assert split=='proof-text'and limit in db
    t=db[limit];d=HERE/t['sample']/'pairs'/limit
    assert d.resolve()==d and sha(d/'lock.json')==t['signature']and sha(d/'truth.json')==t['truth']
    assert read(d/'lock.json')['personal']is False
    pts=[d/'old.pdf',d/'new.pdf']
    assert all(p.resolve()==p for p in pts)and [sha(p)for p in pts]==t['inputs']
    yield d,pts,t['inputs']
def main(pack):
    run.available=available
    os.environ['PF_TEST']=str(app)
    results={};delta=collections.Counter()
    for group in wanted:
        for k,t in sorted(db.items()):
            if t['sample']!=group:continue
            loc=root/'records'/(k+'.json')
            meta=root/'outputs'/'pfpages'/k/'run.json'
            if not loc.is_file():
                assert not pack
                subprocess.run([sys.executable,HERE/'ramcheck.py','3790','19200'],check=True,stdout=subprocess.DEVNULL)
                if not meta.is_file():run.run(['pfpages'],'proof-text',k)
                hit=read(meta)
                d,inputs,target=next(available('proof-text',k))
                assert target==hit['input_sha256']and(not hit['ok']or hit['qa']==sha(app))
                with fitz.open(inputs[1])as new:value=grade.grade_one(d,'pfpages',new,{})
                results0={(z['id'].split('/')[1],z['method'][7:]):z for z in value['rows']}
                assert len(results0)==len(old[k])==3*t['n']
                changes=[]
                for idx,m,truth,kind,literal,orig,prior in old[k]:
                    y=results0.pop((idx,m))
                    assert [y['truth'],y['kind'],int(y['literal'])]==[truth,kind,literal]
                    last=[y['pred'],y['result'],int(y['body']and y['n']==1)]
                    if prior!=last:changes.append([idx,m,prior,last])
                assert not results0
                save(loc,dict(before=key,log=sha(meta),ok=hit['ok'],issues=value['issues'],n=len(value['rows']),changes=changes))
                print(group,k,hit['ok'],len(changes),flush=True)
                gc.collect();fitz.TOOLS.store_shrink(91)
            result=results[k]=read(loc);hit=read(meta)
            assert result['before']==key and sha(meta)==result['log']and result['ok']==hit['ok']
            assert hit['input_sha256']==t['inputs']and all(sha(meta.parent/name)==h for name,h in hit['out'].items())
            if result['changes']:delta[group]+=len(result['changes'])
    print('complete',save(root/'after.json',dict(before=key,pairs=results)),delta)
if __name__=='__main__':
    db,old,key=register()
    if sys.argv[1]=='run':main(False)
    if sys.argv[1]=='check':main(True)
