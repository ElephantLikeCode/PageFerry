"""Post-inspection rerun. Retain all jobs, including failures and clean controls."""
from copy_stage import *
import subprocess,os
from collections import defaultdict,Counter
import plate_compare as pc
from wrapper_truth import measure
def prep():
    docs=lock();inputs=read(base/'full.json')
    eligible={key:j for key,j in inputs['editions'].items()if not j['native']and not j['exclude']}
    scripts=['pen_repeat.py','pen_repeat.mjs','plate_compare.py','copy_stage.py','reading_copies.py','collection_plan.md','wrapper-study.md','wrapper-render.md','wrapper_truth.py','wrapper_audit.py','wrapper_run.py','pen_count.py']
    assert read(base/'canvas90.json')['jobs']==eligible
    rec=dict(earlier=signature(base/'canvas90.json'),full=signature(base/'full.json'),code={n:signature(here/n)for n in scripts},reader=signature(here/'test96.html'),jobs=eligible)
    assert rec['reader']==read(here/'build96.json')['test']
    for key,j in eligible.items():
        assert not docs[j['id']]['marks']
        assert [signature(p)for p in paths(j)]==[j['source'],j['target']]
    if not(base/'canvas96.json').exists():assert not list(base.glob('ink96-*/*.json'))
    save(base/'canvas96.json',rec)
    return rec
def paths(job):return [raw/job['id']/(name+'.pdf')for name in ('read',job['mode'])]
def execute(rec,j):
    mode=j['mode'];k=j['id'];label='ink96-'+mode
    root=base/label
    root.mkdir(exist_ok=True)
    obs=root/(k+'.json')
    a,b=paths(j)
    inputs=[j['source'],j['target']]
    if not obs.exists():
        subprocess.run([sys.executable,here/'ramcheck.py','3900'if a.stat().st_size+b.stat().st_size>16*2**20 else'3700','34000'],check=True,stdout=subprocess.DEVNULL)
        t=time.monotonic()
        try:
            p=subprocess.run(['node',here/'pen_repeat.mjs',k,mode],capture_output=True,timeout=540)
            (root/(k+'.txt')).write_bytes(p.stdout+b'\n'+p.stderr)
            why='noResult'if p.returncode else''
        except subprocess.TimeoutExpired:why='timeout'
        if why and not obs.exists():
            save(obs,dict(inputs=inputs,runner=why,ms=round((time.monotonic()-t)*1000),app=rec['reader']))
    z=read(obs)
    assert z['inputs']==inputs==[signature(a),signature(b)]and z['app']==rec['reader']
    if not z.get('runner'):assert z['net']==0
    product=obs.with_suffix('.pdf')
    assert z.get('output')==(signature(product)if product.exists()else None)
    path=obs.with_suffix('.measurement')
    if not path.exists():
        pc.base=base;pc.paths=lambda key:(a,b)if key==k else None
        score=pc.assess(k,label);score.pop('error',None)
        score.update(outcome=z.get('runner')or ('blocked'if z.get('err')else'ok'),ms=z['ms'],record=signature(obs),product=z.get('output'))
        for t in score['items']:
            t.update(known=pc.verdict(t),aligned=pc.position(t),faithful=pc.accepted(t))
        save(path,score)
    score=read(path)
    assert score['product']==z.get('output')and score['record']==signature(obs)and score['returned']==bool(z.get('output'))
    n=Counter(documents=1,pages=score['source'],ready=int(score['returned']),claims=score['claimed'],blocked=int(score['outcome']!='ok'),
        unchanged=int(bool(score.get('original'))),stamps=int(bool(score.get('stamps'))))
    for t in score['items']:
        painted='kind'in t
        written=bool(t.get('claim')!=None and score['returned'])
        secure=bool(t['known'])
        outline=bool(t['aligned'])
        n.update(proxy=int(painted),known=int(secure),written=int(written),knownWritten=int(secure and written),
            pageError=int(secure and written and t['claim']!=t['j']),aligned=int(secure and outline),
            faithful=int(secure and t['faithful']),inside=int(secure and outline and t.get('inside',1)<=.14),
            unknown=int(not secure and written),noProxy=int(not painted and written))
    assert n['written']==(n['claims']if n['ready']else 0)
    fitz.TOOLS.store_shrink(95);gc.collect()
    print(k,mode,score['outcome'],score['ms'],*[n[name]for name in ['proxy','known','written','knownWritten','aligned','faithful','unknown']],flush=True)
    return dict(phase='design'if j['inspection']else'validation',record=signature(obs),grade=signature(path),output=z.get('output'),
        groups=dict(n),ms=z['ms'],outcome=score['outcome'])
def main():
    rec=prep()
    print('registered',len(rec['jobs']),signature(base/'canvas96.json'),flush=True)
    if sys.argv[-1]=='lock':return
    cases={};totals=defaultdict(Counter)
    for key in sorted(rec['jobs'],key=lambda key:(key[-3:]=='new',not rec['jobs'][key]['inspection'],key)):
        j=rec['jobs'][key]
        if sys.argv[-1]=='design'and not j['inspection']:continue
        z=execute(rec,j)
        cases[key]=z
        totals[z['phase']+'-'+j['mode']].update(z['groups'])
    assert prep()==rec
    for label,v in totals.items():print(label,dict(v))
    name='design'if sys.argv[-1]=='design'else'scores'
    save(base/('canvas96-'+name+'.json'),dict(before=signature(base/'canvas96.json'),records=cases,totals={k:dict(v)for k,v in totals.items()}))
if __name__=='__main__':main()
