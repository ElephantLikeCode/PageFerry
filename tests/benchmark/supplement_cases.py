"""Confirm follow-up annotations against immutable original event and grading files."""
from pathlib import Path
from collections import Counter
import json,sys,hashlib,re
root=Path(__file__).resolve().parent
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
f=Path(sys.argv[1])
assert digest(f)=='897d2368532a9b8e78c2ff8e0b584fb18cf5949b478e0bb8040d65154468da52'
t=json.loads(f.read_text(encoding='utf-8-sig'))
assert digest(root/'grade.py')==t['grader_sha256']
assert len(t['cases'])==7
for c in t['cases']:
    d=c['dataset'];g=c['sample'];k=c['adapter'];a=root/d
    assert (d,g)in [('shelf','sh01'),('references','ar08'),('references','ar15'),('references','ar28')]and k in ('align','exactmap','cloner')
    u=a/'outputs'/k/g/'run.json'
    v=a/'scores'/(g+'-'+k+'.json')
    assert digest(u)==c['original_run_sha256']and digest(v)==c['original_score_sha256']
    assert c['input_sha256']==json.loads(u.read_bytes())['input_sha256']
    assert c['original_status']=='TimeoutExpired'
    assert all(c['attempts'][k]['exit']==0 for k in ['samever','upd1','upd2'])
    v0=json.loads(v.read_bytes())
    assert all(row['result']=='failed'for row in v0['rows'])
    assert {row['id']for row in v0['rows']}=={row['id']for row in c['scores']}
rows=[a for c in t['cases'] for a in c['scores']]
assert len(rows)==t['observed_rows']and len({w['id']for w in rows})==t['unique_annotation_ids']
assert Counter(w['kind']+'/'+w['category']for w in rows)==t['count_by_kind_result']
assert not any(w['near']for w in rows)
print(len(rows),t['count_by_kind_result'])
# Publish an additive numerical supplement, with no project paths or logs.
def read(path):return json.loads(path.read_bytes())
def write(path,data):
    out=root/'supplement'/path
    out.parent.mkdir(exist_ok=True)
    assert out.resolve().parent==(root/'supplement').resolve()and not out.is_symlink()
    b=(json.dumps(data,separators=(',',':'),ensure_ascii=True,sort_keys=True)+'\n').encode()
    if not out.exists():
        with out.open('xb') as f:f.write(b)
    assert out.read_bytes()==b
    print(path,digest(out))
def case_id(x):
    assert re.fullmatch(r'(?:ar|sh)\d{2,3}/case-\d{4}',x)
    return x
def strip(c):
    detail=[]
    for row in c['scores']:
        ref=row['kind'];kind=row['category']
        assert ref in ('unknown','retained')and kind in ('defer','page','disjoint','blank','placed_unknown')
        detail.append([case_id(row['id']),ref,kind])
    copies=[c['attempts'][v]for v in ('samever','upd1','upd2')]
    assert all(x['exit']==0 and x['output_bytes']>0 and re.fullmatch('[a-f0-9]{64}',x['output_sha256'])for x in copies)
    return dict(dataset=c['dataset'],key=c['sample'],tool=c['adapter'],code=c['original_status'],
        original=dict(run=c['original_run_sha256'],score=c['original_score_sha256']),
        elapsed=c['old_sec'],delay=c['fault_after_seconds'],pdf=[x['output_sha256']for x in copies],rows=sorted(detail))
clean=[strip(c)for c in t['cases']]
write('cloner.json',dict(schema=1,origin='TimeoutExpired',versions=['1.26.5','1.26.7','1.26.7'],grade=t['grader_sha256'],
      receipt=digest(f),comparisons=clean))
g=root/'field48';results=[];hashes=[]
raw=read(g/'outputs/gamma/ar268/run.json')
assert raw.get('error')=='URLError'and '10060'in raw['detail']
original=dict(run=digest(g/'outputs/gamma/ar268/run.json'),score=digest(g/'scores/ar268-gamma.json'))
for k in ['first','second']:
    d=root/'support48'/('gamma-'+k)
    plan=read(d/'plan.json');proof=read(d/'proof.json')
    assert plan['input_sha256']==raw['input_sha256']
    assert (plan['code']['original'],plan['code']['score'])==(original['run'],original['score'])
    assert plan['code']['grade']==digest(root/'grade.py')
    assert proof==dict(before=digest(d/'plan.json'),after=digest(d/'gamma.json'),result=digest(d/'outputs/gamma/ar268/run.json'))
    assert read(d/'outputs/gamma/ar268/run.json')['ok']
    hashes.append(proof)
    details=sorted([case_id(i['id']),i['method'],i['result'],bool(i['near'])]for i in read(d/'gamma.json')['rows'])
    assert all(row[1]in ('gamma','gamma_plain','gamma_all')and row[2]in ('defer','exact','disjoint','extra','partial','shift','page','blank')for row in details)
    results.append(details)
assert results[0]==results[1]and len(results[0])==75
write('gamma.json',dict(schema=1,key='ar268',grade=t['grader_sha256'],origin='URLError10060',
    original=original,replays=hashes,rows=results[0]))
