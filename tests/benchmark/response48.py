"""Independent one-case sensitivity test for a loopback timeout.
Do not modify registration, outputs or scoring inside the original study.
"""
from pathlib import Path
import sys,os,hashlib,json,subprocess
import field48_gate as pilot
import field48_freeze as plan
from run import read,save,sha,DATA,HERE
import run,grade,gamma_local
assert gamma_local.SERVER=='http://127.0.0.1:19041'
plan.freeze()
case='ar268'
d,files,sigs=next(pilot.indexed('hold',case))
p0=DATA/'outputs/gamma'/case/'run.json'
s0=DATA/'scores'/(case+'-gamma.json')
e=read(p0)
assert e['input_sha256']==sigs and e['ok']==False and e['error']=='URLError'and'10060'in e['detail']
assert len(read(s0)['rows'])==75 and all(x['result']=='failed'for x in read(s0)['rows'])
before=dict(original=sha(p0),score=sha(s0),plan=sha(DATA/'registration.json'),pairs=sha(d/'lock.json'),grade=sha(HERE/'grade.py'),driver=sha(HERE/'run.py'))
follow=HERE/'support48'/('gamma-'+sys.argv[1]);follow.mkdir(parents=True,exist_ok=True)
f=follow/'plan.json'
original=dict(key=case,code=before,count=25,input_sha256=sigs,method='gamma')
if f.exists():assert read(f)==original
else:save(f,original)
run.DATA=grade.DATA=follow
run.run(['gamma'],'hold',case)
new=follow/'outputs'/'gamma'/case/'run.json'
z=read(new)
print(z.get('error','ok'),z.get('sec'),flush=True)
assert z['ok']
with grade.fitz.open(files[1])as doc:
    score=grade.grade_one(d,'gamma',doc,{})
assert len(score['rows'])==75 and score['state']=='ok'
grade.brief(score['rows'])
q=follow/'gamma.json'
if q.exists():assert read(q)==score
else:save(q,score)
assert before['original']==sha(p0)and before['score']==sha(s0)
save(follow/'proof.json',dict(before=sha(f),after=sha(q),result=sha(new)))
print('separate',sha(q))
