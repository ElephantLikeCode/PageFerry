"""Follow-up. The original failed export stays in the primary totals.
All proposed matches are accepted by a runner; there is no human judgement.
"""
from plate_study import *
from plate_compare import assess,verdict,accepted,position
import gc
def plan():
    values=check()
    assert len(values)==32
    source=read(base/'arch.json')
    assert source['reader']==sha((r/'test86.html').read_bytes())
    files={k:[sha(p.read_bytes())for p in pair(k,m,'direct')]for k,m in values.items()}
    baseline={k:sha((base/'direct'/(k+'.measurement')).read_bytes())for k in values}
    controls=[]
    for k in values:
        info=read(base/'direct'/(k+'.measurement'))
        if info['claimed']and not info['returned']:controls.append(k)
    assert controls==['n109']
    jobs={}
    for num in ('86','88'):
        app=read(r/('build'+num+'.json'))
        for ui in [True,False]:
            if not ui and num=='86':continue
            label='view'+num if ui else 'again'+num
            build=('v0'+num+'.html')if ui else('test'+num+'.html')
            h=sha((r/build).read_bytes())
            assert h==app['app'if ui else'test']
            jobs[label]=dict(pairs=controls if ui else list(values),ui=ui,build=build,version=h)
    spec=dict(study=sha((base/'arch.json').read_bytes()),original=baseline,files=files,jobs=jobs,
        code={p:sha((r/p).read_bytes())for p in ['plate_compare.py','plate_study.py','retry_reader.mjs','retry_reader.py','reading-follow.md']})
    f=base/'after88.json'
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
            result=subprocess.run(['node',r/'retry_reader.mjs',name,k],timeout=640,capture_output=True)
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
        score=assess(k,name)
        score.pop('error',None)
        score['obs']=sha(file.read_bytes())
        score['outcome']=state.get('runner')or ('refused'if state.get('err')else'ok')
        fixed(proof,score)
    reference=read(base/'direct'/(k+'.measurement'))
    score=read(proof)
    assert score['obs']==sha(file.read_bytes())
    assert bool(score['returned'])==bool(state['output'])
    assert score['raw']==reference['raw']and not score['raw']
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
    print('recorded',sha((base/'after88.json').read_bytes()),flush=True)
    if 'prepare'in sys.argv:return
    final={}
    for name,c in jobs['jobs'].items():
        final[name]={}
        keys=sorted(c['pairs'],key=lambda k:(k!='n109',k))
        total=Counter()
        for k in keys:
            value=run(jobs,name,k);final[name][k]=value
            if value['phase']=='validation':total.update(value['total'])
        print(name,dict(total),flush=True)
    assert plan()==jobs
    fixed(base/'after88-scores.json',dict(lock=sha((base/'after88.json').read_bytes()),results=final))
if __name__=='__main__':main()
