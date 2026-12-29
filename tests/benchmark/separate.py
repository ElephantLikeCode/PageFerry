"""Isolate the two coupled reader adapters. Keep the original run.
Separately test file inputs in the two sealed web releases with a
longer wall time and no 2-way base64 transport. No change to matching.
"""
from run import *
import importlib.util,grade,desk_grade,zotero_engine
from collections import defaultdict
base=HERE/'shelf'
assert DATA==base/'detached'
pair=base/'pairs/sh01'
tools=['zotero','margin11','view083','view084']
def lock():
    DATA.mkdir(exist_ok=True)
    meta=read(pair/'lock.json')
    assert not meta['personal'] and meta['n']==92 and meta['gold']==sha(pair/'truth.json')
    assert sha(base/'registration.json')=='70209631bd6950be0e27fc9bd27815501937833058945542c89483f2f8ec581c'
    source=read(base/'registration.json')
    assert source['books'][pair.name]==sha(pair/'lock.json')
    files=[pair/'old.pdf',pair/'new.pdf']
    hashes=[sha(x)for x in files]
    assert hashes==meta['input_sha256']
    receipts={k:sha(HERE/k) for k in ['separate.py','direct-load.mjs','zotero_engine.py','zotero_engine.mjs','grade.py','desk_grade.py']}
    first={}
    for tag in ('pf083','zotero','margin11'):
        f=base/'outputs'/tag/'sh01/run.json'
        saved=read(f)
        assert not saved['ok']and saved['input_sha256']==hashes
        first[tag]=sha(f)
    apps={tag:sha(HERE/('v0'+tag[-2:]+'.html'))for tag in tools if tag.startswith('view')}
    for key,val in apps.items():assert val==read(HERE/('build'+key[-2:]+'.json'))['app']
    plan=dict(case=sha(pair/'lock.json'),source=sha(base/'registration.json'),first=first,code=receipts,
        apps=apps,tools=tools,seconds=dict(view=1200,reader=360))
    f=DATA/'prior.json'
    if f.exists():assert plan==read(f)
    else:
        assert not (DATA/'outputs').exists()
        save(f,plan)
    print('locked',sha(f),flush=True)
    return files,hashes,plan
def assess(reader,dest,tag,status):
    if reader:
        with fitz.open(pair/'new.pdf')as b:
            result=grade.grade_one(pair,tag,b,{})
            assert not sum(result['issues'].values())
            return result['rows']
    return desk_grade.read_rows(pair,dest,read(pair/'lock.json'),{tag:'raw.pdf'},status['ok'])[tag]
def execute(tag):
    files,hashes,plan=lock()
    if tag=='register':return
    if tag=='finish':return finish()
    assert tag in tools
    dest=DATA/'outputs'/tag/pair.name;dest.mkdir(parents=True,exist_ok=True)
    reader=tag in ('zotero','margin11')
    stamp=dest/'run.json'
    if not stamp.exists():
        params={}
        if reader:
            info=zotero_engine.position_data(files[0],hashes)
            assert len(info['annotations'])==92
            targets=[str(dest/'positions.json')if k==tag else '-'for k in tools[:2]]
            cmd=['node','--experimental-strip-types',HERE/'zotero_engine.mjs',LAB/'src',*files,*targets]
            params['input']=json.dumps(info,ensure_ascii=True,separators=(',',':')).encode('ascii')
        else:
            cmd=['node',HERE/'direct-load.mjs',HERE/('v0'+tag[-2:]+'.html'),*files,dest]
        ttl=plan['seconds']['reader'if reader else'view']
        t0=time.perf_counter()
        try:
            run=subprocess.run(cmd,capture_output=True,timeout=ttl,**params)
            (dest/'run.log').write_bytes(run.stdout+b'\n'+run.stderr)
            code=run.returncode
        except subprocess.TimeoutExpired:
            code='timeout'
        elapsed=round(time.perf_counter()-t0,2)
        ok=code==0
        if ok and reader:
            assert Counter(z['key']for z in info['annotations'])==Counter(z['key']for z in read(dest/'positions.json'))
        assert hashes==[sha(f)for f in files]
        row=dict(key=pair.name,input_sha256=hashes,tool=tag,ok=ok,sec=elapsed,exit=code)
        row['out']={p.name:sha(p)for p in dest.iterdir()if p.name not in ('run.json','run.log')and p.is_file()}
        save(stamp,row)
    status=read(stamp)
    assert status['input_sha256']==hashes
    rows=assess(reader,dest,tag,status)
    tally=Counter();labels={}
    for rec in rows:
        if rec['method']!=tag:continue
        key=rec['id']
        assert key not in labels
        labels[key]=[rec['truth'],rec['pred'],rec['result']]
        known=rec['positive']
        tally['known'if known else'unknown']+=1
        tally['failed']+=rec['result']=='failed'
        if known:
            tally['hit']+=rec['result']=='exact'
            tally['wrong']+=rec['result']not in ('failed','exact','defer')
        else:tally['proposed']+=bool(rec['pred'])
    assert len(labels)==92 and tally['known']==18
    result=dict(labels=labels,tally=dict(tally),time=status['sec'],ok=status['ok'],status=sha(stamp))
    f=DATA/(tag+'.json')
    if f.exists():assert result==read(f)
    else:save(f,result)
    print(tag,status['ok'],dict(tally),status['sec'],flush=True)
def finish():
    allnotes={k:read(DATA/(k+'.json'))for k in tools}
    assert len({json.dumps({i:t[0]for i,t in v['labels'].items()},sort_keys=True)for v in allnotes.values()})==1
    out=dict(seal=sha(DATA/'prior.json'),runs=allnotes)
    f=DATA/'tables.json'
    if f.exists():assert read(f)==out
    else:save(f,out)
if __name__=='__main__':execute(sys.argv[1])
