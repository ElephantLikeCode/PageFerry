"""Run and grade the three strata with the same fixed candidate."""
from plate_prepare import *
from plate_compare import assess,preserved,compare,position,accepted,verdict,table
import subprocess,os,sys,gc
from collections import Counter
def check():
    protocol()
    item=read(base/'catalogue.json')
    assert item['lock']==sha((base/'arch.json').read_bytes())
    assert len(item['files'])==32
    return item['files']
def pair(k,m,mode):
    x=dest/k/'annotated.pdf'
    if m['status']not in ['ready','missingReference']:return
    if mode=='direct':
        if m['status']!='ready':return
        y=dest/k/(m['file']+'.pdf');out=m['reference']
    else:
        ctrl=m.get('synthetic',{}).get(mode,{})
        if ctrl.get('status')!='ok':return
        y=base/'controls'/k/(mode+'.pdf')
        out=ctrl['sha256']
    assert x.is_file()and y.is_file()
    assert all(not p.is_symlink()and p.resolve().is_relative_to(base.resolve())for p in [x,y])
    assert [sha(z.read_bytes())for z in [x,y]]==[m['original'],out]
    return x,y
def verify(k,m,mode):
    pair0=pair(k,m,mode)
    if not pair0:return
    f=base/mode/(k+'.json')
    if not f.exists():return
    obs=read(f)
    assert obs['app']==read(base/'arch.json')['reader']
    assert obs['inputs']==[sha(v.read_bytes())for v in pair0]
    if obs.get('runner'):
        assert obs['runner']in ['timeout','noResult']
        return obs
    assert obs['net']==0
    if obs.get('output'):
        assert obs['output']==sha(f.with_suffix('.pdf').read_bytes())
    return obs
def run_task(k,m,mode):
    src=pair(k,m,mode)
    if not src:return
    if verify(k,m,mode):return
    folder=base/mode;folder.mkdir(exist_ok=True)
    result=folder/(k+'.json')
    size=sum(p.stat().st_size for p in src)//1048576
    guard=3900 if size>16 or m['pages']>55 else 3700
    subprocess.run([sys.executable,r/'ramcheck.py',str(guard),'39500'],check=True,stdout=subprocess.DEVNULL)
    t=time.monotonic()
    try:
        proc=subprocess.run(['node',r/'plate_trial.mjs',k,mode],capture_output=True,timeout=540)
        (folder/(k+'.txt')).write_bytes(proc.stdout+b'\n'+proc.stderr)
        status='ok'if proc.returncode==0 else 'noResult'
    except subprocess.TimeoutExpired:
        status='timeout'
    if status!='ok'and not result.is_file():
        fixed(result,dict(runner=status,inputs=[sha(v.read_bytes())for v in src],
            app=read(base/'arch.json')['reader'],ms=round((time.monotonic()-t)*1000)))
    obj=verify(k,m,mode)
    assert obj
    print(k,mode,status,'blocked'if obj.get('err')else len(obj.get('rows',[])),round(obj['ms']/1000,1),flush=True)
def grade_controls(k,m,mode,obj):
    assert mode in ('reverse','mixed')
    x,y=pair(k,m,mode)
    a=fitz.open(x);b=fitz.open(y)
    ctrl=m['synthetic']['items']
    out=fitz.open(base/mode/(k+'.pdf'))if obj.get('output')else None
    rows={r['old']-1:r['page']-1 for r in obj.get('rows',[])}
    res=dict(source=len(a),target=len(b),returned=bool(out),claimed=len(rows),items=[])
    if out:
        extra=[p.number for p in out for n,kind,_ in out.page_annot_xrefs(p.number)if kind==fitz.PDF_ANNOT_STAMP]
        res.update(original=preserved(b,out,res),stamps=sorted(extra)==sorted(rows.values()))
    for mark in ctrl:
        i=mark['i']
        rec=dict(i=i,kind=mark['kind'],groups=mark['groups'],claim=rows.pop(i,None),status=mark['change']if mode=='mixed'else 'layout')
        if rec['claim']is not None and out:rec['wrote']=True
        res['items'].append(rec)
        if mode=='mixed':continue
        j=mark[mode];p=a[i];q=b[j]
        if not table(p,q):continue
        rec['j']=j
        # Identical plate after removal required. Compare two renders
        # of the target and the registered source with/without paint.
        raw=render(p)
        kind,n,without,draw=art(p)
        assert kind==mark['kind']and n==mark['groups']
        assign(a,i,without)
        clean=render(a[i]);target=render(q)
        after=render(out[j],True)if out and rec['claim']==j else None
        rec.update(compare(raw,clean,target,after))
        rec.update(translation=[0,0,1],same=True)
        del raw,clean,target,after
    for i,j in rows.items():
        res['items'].append(dict(i=i,claim=j,status='other'))
    a.close();b.close()
    if out:out.close()
    return res
def evaluate(k,m,mode):
    data=verify(k,m,mode)
    if data is None:return
    mf=base/mode/(k+'.json')
    out=base/mode/(k+'.measurement')
    if out.is_file():
        rec=read(out)
        assert rec['trial']==sha(mf.read_bytes())
        return rec
    try:
        res=assess(k,mode) if mode=='direct' else grade_controls(k,m,mode,data)
        res.pop('error',None)
    except Exception as e:
        print(k,mode,'independent audit error',type(e).__name__,str(e)[:120],flush=True)
        raise
    res.update(trial=sha(mf.read_bytes()),id=k,mode=mode,ms=data['ms'],
       outcome=data.get('runner')or ('refused'if data.get('err')else 'ok'))
    for v in res['items']:
        v.update(known=verdict(v),aligned=position(v),faithful=accepted(v))
    fixed(out,res)
    gc.collect()
    fitz.TOOLS.store_shrink(99)
    return res
def sweep(mode,action):
    meta=check()
    assert mode in ['direct','reverse','mixed']
    for k,v in meta.items():
        if not pair(k,v,mode):continue
        if action=='run':run_task(k,v,mode)
        if action in ['grade','run']:
            assert evaluate(k,v,mode)
    if action in ['grade','run','show']:
        for group in ['design','validation']:
            q=Counter()
            for k,v in meta.items():
                if v['part']!=group:continue
                file=base/mode/(k+'.measurement')
                if not file.exists():continue
                rec=read(file)
                q.update(docs=1,returned=int(rec['returned']),claims=rec['claimed'],blocked=int(rec['outcome']!='ok'))
                for t in rec['items']:
                    known=t['known'];claim=t.get('claim')is not None
                    q.update(raw=1,known=int(known),confirmed=int(known and claim),
                      position=int(known and t['aligned']),faithful=int(t['faithful']),
                      unknown=int(not known and claim),alternate=int(known and claim and t.get('j')!=t.get('claim')))
            print(group,mode,dict(q),flush=True)
if __name__=='__main__':sweep(*sys.argv[1:])
