"""Follow-up. The original failed export stays in the primary totals.
All proposed matches are accepted by a runner; there is no human judgement.
"""
from plate_study import *
from plate_compare import assess,verdict,accepted,position
import gc
def inspect_reverse(k,m,job,obj):
    mode='reverse'
    assert mode in ('reverse','mixed')
    x,y=pair(k,m,mode)
    a=fitz.open(x);b=fitz.open(y)
    ctrl=m['synthetic']['items']
    out=fitz.open(base/job/(k+'.pdf'))if obj.get('output')else None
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

def plan():
    values={k:m for k,m in check().items()if pair(k,m,'reverse')}
    assert len(values)==29
    source=read(base/'arch.json')
    assert source['reader']==sha((r/'test86.html').read_bytes())
    files={k:[sha(p.read_bytes())for p in pair(k,m,'reverse')]for k,m in values.items()}
    baseline={k:sha((base/'reverse'/(k+'.measurement')).read_bytes())for k in values}
    controls=[]
    for k in values:
        info=read(base/'reverse'/(k+'.measurement'))
        if info['claimed']and not info['returned']:controls.append(k)
    assert controls==['n012']
    jobs={}
    for num in ('86','88'):
        app=read(r/('build'+num+'.json'))
        for ui in [True,False]:
            if not ui and num=='86':continue
            label='flipview'+num if ui else 'flipagain'+num
            build=('v0'+num+'.html')if ui else('test'+num+'.html')
            h=sha((r/build).read_bytes())
            assert h==app['app'if ui else'test']
            jobs[label]=dict(pairs=controls if ui else list(values),ui=ui,build=build,version=h)
    spec=dict(study=sha((base/'arch.json').read_bytes()),original=baseline,files=files,jobs=jobs,
        code={p:sha((r/p).read_bytes())for p in ['plate_compare.py','plate_study.py','retry_reverse.mjs','retry_reverse.py','reverse-follow.md']})
    f=base/'flip88.json'
    if not f.exists():assert all(not(base/k).exists()for k in jobs)
    fixed(f,spec)
    return spec
def run(plan,name,k):
    trial=plan['jobs'][name]
    file=base/name/(k+'.json')
    proof=file.with_suffix('.measurement')
    target=file.with_suffix('.pdf')
    version=trial['version']
    inputs=plan['files'][k]
    if not proof.exists():
        subprocess.run([sys.executable,r/'ramcheck.py','3960','25300'],check=True,stdout=subprocess.DEVNULL)
    if not file.exists():
        file.parent.mkdir(exist_ok=True)
        t=time.monotonic()
        try:
            result=subprocess.run(['node',r/'retry_reverse.mjs',name,k],timeout=640,capture_output=True)
            (base/name/(k+'.log')).write_bytes(result.stdout+result.stderr)
            issue=None if result.returncode==0 else'noResult'
        except subprocess.TimeoutExpired:issue='timeout'
        if issue:
            assert not target.exists()
            fixed(file,dict(rows=[],inputs=inputs,err='runner',runner=issue,app=version,output=None,ms=int((time.monotonic()-t)*1000)))
    state=read(file)
    assert state['app']==version and state['inputs']==inputs and not state.get('net')
    assert not target.is_file() or not target.is_symlink()
    assert bool(target.is_file())==bool(state['output'])
    if target.is_file():assert sha(target.read_bytes())==state['output']
    if not proof.is_file():
        meta=read(base/'catalogue.json')['files'][k]
        score=inspect_reverse(k,meta,name,state)
        score.pop('error',None)
        score['obs']=sha(file.read_bytes())
        score['outcome']=state.get('runner')or ('refused'if state.get('err')else'ok')
        fixed(proof,score)
    reference=read(base/'reverse'/(k+'.measurement'))
    score=read(proof)
    assert score['obs']==sha(file.read_bytes())
    assert bool(score['returned'])==bool(state['output'])
    assert len(score['items'])==len(reference['items'])
    report=Counter()
    checks=[]
    for old,new in zip(reference['items'],score['items']):
        assert old['i']==new['i']and old['status']==new['status']
        assert old['known']==verdict(new)
        assert old.get('j')==new.get('j')
        hit=new.get('claim')is not None
        written=bool(hit and score['returned'])
        known=old['known']
        placed=bool(written and new.get('claim')==new.get('j'))
        aligned=bool(known and position(new))
        good=accepted(new)
        inner=bool(aligned and new['inside']<=.14)
        checks.append(dict(known=known,old=bool(old.get('claim')is not None),offered=hit,written=written,
            owner=placed,aligned=aligned,strict=good,inner=inner,loose=bool(aligned and new['delta']<=.20)))
        report.update(proxy=1,known=int(known),offered=int(hit),written=int(written),knownWritten=int(known and written),
            aligned=int(aligned),strict=int(good),inside=int(inner),unknown=int(written and not known),changed=int(new.get('claim')!=old.get('claim')))
    assert score['claimed']==len(state['rows'])==report['offered']
    z=dict(rows=checks,total=dict(report),output=state['output'],outcome=score['outcome'],ms=state['ms'],
        receipt=score['obs'],graded=sha(proof.read_bytes()),phase='design'if int(k[-2:])<4 else'validation')
    if score['returned']:
        z.update(unchanged=score['original'],stamps=score['stamps'],peak=score['hidden_peak'])
    fitz.TOOLS.store_shrink(99);gc.collect()
    print(k,name,z['outcome'],z['ms'],report['known'],report['written'],report['aligned'],report['strict'],flush=True)
    return z
def main():
    jobs=plan()
    print('recorded',sha((base/'flip88.json').read_bytes()),flush=True)
    if 'prepare'in sys.argv:return
    final={}
    for name,c in jobs['jobs'].items():
        final[name]={}
        keys=sorted(c['pairs'],key=lambda k:(k!='n012',k))
        total=Counter()
        for k in keys:
            value=run(jobs,name,k);final[name][k]=value
            if value['phase']=='validation':total.update(value['total'])
        print(name,dict(total),flush=True)
    assert plan()==jobs
    fixed(base/'flip88-scores.json',dict(lock=sha((base/'flip88.json').read_bytes()),results=final))
if __name__=='__main__':main()
