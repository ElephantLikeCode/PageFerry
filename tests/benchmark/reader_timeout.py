"""Supplementary pdfanno time budget on public reviews only.
Start after primary runs. Select every timeout, independent of outcomes.
Primary scores and predictions are never replaced. Calibration is in
whole input pairs. Re-check identical glyphs after the longer run.
"""
from pathlib import Path
import sys,subprocess,time,gc
from collections import defaultdict,Counter
from run import *
from grade import grade_one,annotation_key
from ledger_full import metric,dump_details
out=DATA/'reader-time'
out.mkdir(exist_ok=True)
def initial(g):
    assert g in ('reviews','reviewneg')
    files={}
    for d,paths,sigs in available(g):
        key=d.name
        meta=read(d/'lock.json')
        assert meta['personal'] is False and meta['group']=='edition'
        assert meta['gold']==sha(d/'truth.json')
        f=DATA/'outputs/pdfanno'/key/'run.json'
        if not f.exists():
            print('unfinished',key);return
        receipt=read(f)
        assert receipt['input_sha256']==sigs
        files[key]=dict(error=receipt.get('error',''),ok=receipt['ok'],inputs=sigs,ref=meta['gold'],lock=sha(d/'lock.json'),record=sha(f))
    if not files:return
    planned=[k for k,v in files.items()if not v['ok']and v['error']=='TimeoutExpired']
    obj=dict(declared=360,extended=1500,g=g,series=files,rerun=planned,script=sha(Path(__file__)),runner=sha(HERE/'long.py'))
    prior=out/(g+'-before.json')
    if not prior.exists():
        assert not any((DATA/'outputs/pdfanno-long'/k/'run.json').exists()for k in files)
        save(prior,obj)
    assert read(prior)==obj
    print('planned',g,len(files),len(planned),flush=True)
    return obj
def launch(plan):
    from long import extend
    for name in plan['rerun']:
        root=DATA/'pairs'/name
        if not(DATA/'outputs/pdfanno-long'/name/'run.json').is_file():
            subprocess.run([sys.executable,HERE/'ramcheck.py','4020','7800'],check=True,stdout=subprocess.DEVNULL)
            extend(root)
        path=DATA/'outputs/pdfanno-long'/name/'run.json'
        rec=read(path)
        assert rec['input_sha256']==plan['series'][name]['inputs']
def grade(plan):
    g=plan['g']
    records=defaultdict(list)
    files={};lookup={}
    for d,paths,sigs in available(g):
        key=d.name
        service='pdfanno-long'if key in plan['rerun']else'pdfanno'
        base=DATA/'outputs'/service/key
        f=base/'run.json'
        rr=read(f)
        assert rr['input_sha256']==sigs
        with fitz.open(paths[1])as doc:ans=grade_one(d,service,doc,{})
        files[key]=dict(record=sha(f),seconds=rr.get('sec',0),ok=rr['ok'],issues={k:v for k,v in ans['issues'].items() if v})
        vals={}
        if rr['ok']:
            for item in read(base/'positions.json')['results']:
                token=annotation_key(item['old_anchor'].get('note')or'')
                vals[token]=item.get('new_anchor')
        for row in ans['rows']:
            original=row['method']
            if original not in ['pdfanno','pdfanno_plain']:continue
            tag=original.replace('pdfanno','extended')
            z=row.copy();id=z['id']
            point=vals.get(id.partition('/')[2])
            none=bool(z['pred']and point and not point.get('quads'))
            z.update(evidence='extended',kind2=z['kind'],exact=z['result']=='exact',placed=bool(z['pred'])and not none,
                no_geom=none,method=tag,mismatch=z['positive']and bool(z['pred'])and not none and z['result']!='exact')
            records[tag].append(z)
        gc.collect();fitz.TOOLS.store_shrink(93)
    table={};sets=[]
    for tag,rows in records.items():
        sums=metric(rows);assert len({x['id']for x in rows})==len(rows)
        assert sum(sums[k]for k in ('exact','miss','noGeom','fail','defer','block'))==sums['n']
        if g=='reviews':
            sums['unknown']=sums.pop('negative')['unknown']
            sums['unverified']=sums.pop('unsafe').get('unknown',0)
            sums['unknownDetails']=sums.pop('negativeDetail')
            for row in rows:
                if row['kind']=='unknown':
                    row['truth']='unverified'
                    if row['result']=='unsafe':row['result']='placed_unknown'
        sets.append((g,tag,rows))
        table[tag]=sums
        print(tag,*(sums[k]for k in ['total','n','exact','miss','defer','noGeom','fail']),sums.get('unverified',sums.get('unsafe')))
    save(out/(g+'-scores.json'),dict(results=table,receipts=files,first=len(plan['rerun']),restored=sum(files[k]['ok']for k in plan['rerun'])))
    dump_details(out/(g+'-rows.csv'),sets)
if __name__=='__main__':
    plan=initial(sys.argv[1])
    if not plan:sys.exit(2)
    if '--run'in sys.argv:launch(plan)
    if '--score'in sys.argv:grade(plan)
