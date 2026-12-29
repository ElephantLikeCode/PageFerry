"""Isolate the two JS libraries when a shared worker stops.
No previous run, original score, timeout or library is changed.
"""
from acl_measure import *
import zotero_engine as z
import json
batch=base/'separate-r2'
def register():
    cfg=freeze()
    cases={}
    for d,files,inputs in available('hold'):
        for label in ('zotero','margin11'):
            f=base/'outputs'/label/d.name/'run.json'
            x=read(f)
            assert x['input_sha256']==inputs
            if not x['ok']:cases[d.name+'/'+label]=dict(inputs=inputs,original=sha(f))
    plan=pin(batch/'plan.json',dict(firstPlan=sha(base/'separate/plan.json'),cohort=sha(base/'registration.json'),cases=cases,code=sha(Path(__file__)),policy='independent calls on all failed joint jobs'))
    return plan,cases
def test():
    plan,jobs=register()
    scores={}
    for case,entry in sorted(jobs.items()):
        k,t=case.split('/')
        [(d,files,inputs)]=list(available('hold',k))
        assert inputs==entry['inputs']
        pos=z.position_data(files[0],inputs,False)
        assert len(pos['annotations'])==read(d/'lock.json')['n']
        out=batch/'outputs'/t/k
        out.mkdir(parents=True,exist_ok=True)
        proof=out/'run.json'
        if not proof.exists():
            assert not list(out.iterdir())
            budget(3600)
            args=['node','--experimental-strip-types',here/'zotero_engine.mjs',run.LAB/'src',*files,
                  *[str(out/'positions.json')if label==t else '-'for label in ('zotero','margin11')]]
            start=time.monotonic()
            try:proc=subprocess.run(args,input=json.dumps(pos,ensure_ascii=True,separators=(',',':')).encode(),capture_output=True,timeout=360)
            except subprocess.TimeoutExpired:proc=None
            note=dict(key=k,tool=t,input_sha256=inputs,sec=round(time.monotonic()-start,2),ok=False,out={})
            assert [sha(f)for f in files]==inputs
            pin(out/'run.log',proc.stdout+b'\n'+proc.stderr if proc else b'timeout')
            p=out/'positions.json'
            if proc and proc.returncode==0 and p.is_file():
                assert Counter(v['key']for v in pos['annotations'])==Counter(v['key']for v in read(p))
                note.update(ok=True,out={p.name:sha(p)})
            else:note.update(error='exit '+str(proc.returncode)if proc else'timeout')
            pin(proof,note)
        grade.DATA=batch
        with fitz.open(files[1])as doc:y=grade.grade_one(d,t,doc,{})
        grade.DATA=base
        gold=read(d/'truth.json')
        body=[compact_row(r,gold[r['id'].split('/')[1]])for r in y['rows']]
        scores[case]=dict(source=sha(proof),ok=read(proof)['ok'],issues=y['issues'],rows=body)
        print(case,read(proof)['ok'],Counter(v['result']for v in body if v['kind']=='printed'and v['method']==t),flush=True)
    print('independent',len(scores),pin(batch/'results.json',dict(plan=plan,scores=scores)))
if __name__=='__main__':test()
