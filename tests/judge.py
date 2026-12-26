"""Independent scoring. Has access to reference annotations, never imported at runtime."""
import os,sys,json,functools,collections,csv
from pathlib import Path
source=Path(os.environ['PF_AUDIT'])
sys.path.insert(0,str(source/'audit'))
from score import centers,classify,observe,fitz
base=Path('qa')/os.environ.get('PF_RUN','audit')
stats=collections.Counter()
results=[]
def evaluate(tag):
    fn=source/'fixtures'/(tag+'.json')
    if not fn.is_file():return
    data=json.loads(fn.read_text(encoding='utf8'))
    pred=json.loads((base/(tag+'.json')).read_text(encoding='utf8'))
    orig=fitz.open(source/data['old'])
    known={a.info['content']:a.info['id'] for pg in orig for a in pg.annots()} if tag=='fcom' else {}
    dest=fitz.open(source/data['new'])
    @functools.lru_cache(maxsize=100)
    def get(pg):
        return centers(dest[pg-1])
    def uid(r):
        return known.get(r['note']) or (r['note'].split(' | ')[0].split(' ')[1] if r['note'].startswith('Audit ') else r['note'])
    opts={uid(r):r for r in pred}
    assert len(pred)==len(opts),(tag,len(pred),len(opts))
    saved=observe(base/(tag+'.pdf'),known) if '--saved' in sys.argv and (base/(tag+'.pdf')).is_file() else {}
    assert len(pred)==len(data['rows']), (tag,len(pred),len(data['rows']))
    if '--saved' in sys.argv:
        expected={k for k,r in opts.items() if r['status']=='same'}
        represented=set(saved) & set(opts)
        assert represented==expected,(tag,"output identities",expected-represented,represented-expected)
    count=collections.Counter()
    for row in data['rows']:
        r=opts.get(row['uid'],{})
        choices=r.get('opts') or [{}]
        targets=[classify(row,x,get)[0] for x in choices]
        first=targets[0]
        ok=first=='exact'
        permitted=row['policy']=='auto'
        ready=r.get('status')=='same'
        safe=permitted and ok
        if tag in ('unseen','holdout'):group=row['group']
        elif tag.startswith('rev-'):group='revisions'
        elif tag.startswith(('real-','outline-')):group='unchanged'
        else:group=tag+'-'+row['policy']
        record=dict(tag=tag,group=group,uid=row['uid'],policy=row['policy'],page=row['page'],status=r.get('status','absent'),reason=r.get('reason','absent'),first=first,topk='exact' in targets,quote=r.get('quote',''),match=choices[0].get('quote',''),written=classify(row,saved.get(row['uid'],{}),get)[0],automatic=ready)
        results.append(record)
        count[group]+=1
    orig.close();dest.close()
for tag in [x for x in sys.argv[1:] if not x.startswith('-')] or [p.stem for p in sorted(base.glob('*.json'))]:
    evaluate(tag)
with open(base/'scores.csv','w',encoding='utf-8-sig',newline='') as out:
    w=csv.DictWriter(out,fieldnames=results[0].keys());w.writeheader();w.writerows(results)
print('Group                       All  Safe  Bad   #1  Any  None Written')
for name in sorted({r['group'] for r in results}):
    rows=[r for r in results if r['group']==name]
    print(f"{name:26s} {len(rows):4d} {sum(r['automatic'] and r['policy']=='auto' and r['first']=='exact' for r in rows):5d} {sum(r['automatic'] and (r['policy']!='auto' or r['first']!='exact') for r in rows):4d} {sum(r['first']=='exact' for r in rows):4d} {sum(r['topk'] for r in rows):4d} {sum(r['first']=='none' for r in rows):5d} {sum(r['written']=='exact' for r in rows):6d}")
if '--saved' in sys.argv:
    bad=[(r['tag'],r['uid'],r['first'],r['written']) for r in results if r['automatic'] and r['written']!='exact']
    print('Written mismatches',len(bad),bad[:8])
    assert not bad
    assert not any(r['automatic'] and r['policy']!='auto' for r in results), 'unsafe batch'
