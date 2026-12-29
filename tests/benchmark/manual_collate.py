"""Collect only IDs, classes and numbers for the PSF comparison.
No text, selection content, local path, PDF object, log or caption is copied.
"""
from manual_eval import *
import re,csv,io
from collections import defaultdict
from manual_fetch import record,pin
from pathlib import Path
def methods(t):
    if t=='hypothesis':return ['hypothesis','quote']
    return [k for k in judge.outputs(t)if k!='pf096_top']
def cells(z,v):
    label=z['result']
    hit=bool(z['pred'])
    if v['kind']!='retained'and hit:
        assert label in ('unsafe','duplicate')
        label='written'if v['kind']=='removed'else'unknown'if v['kind']=='unknown'else'elsewhere'
        if v['kind']=='double'and z.get('on_copy'):
            page=int(z['pred'].split('-')[0][1:])-1
            label=['first','second'][v['targets'].index(page)]
            if not z.get('on_copy_exact'):label+='_off'
    assert z['positive']==(v['kind']=='retained')
    assert not z['positive']or (z['truth']==z['pred'])==(label=='exact')
    return [label,int(z['near']),int(z.get('readback',False)),int(z['body']and z['n']==1)]
def runs(d,truth,active,checks):
    table=defaultdict(dict)
    for engine in active:
        out=DATA/'outputs'/engine/d.name
        score=DATA/'scores'/(d.name+'-'+engine+'.json')
        sig=check(d,engine);meta=read(out/'run.json')
        x=read(score)
        assert sig==x['receipt']and x['registration']==sha(DATA/'registration.json')
        assert x['grader']==sha(HERE/'manual_eval.py')
        details={k:v for k,v in x['issues'].items()if v}
        assert all(re.fullmatch('[A-Za-z0-9_-]+',k)and isinstance(v,int)for k,v in details.items())
        err=meta.get('error','')
        assert re.fullmatch('[A-Za-z0-9_]*',err)
        if meta.get('child'):assert meta['child']=='1.26.7'
        checks[engine][d.name]=dict(run=sig,score=sha(score),ok=meta['ok'],error=err,outputs=meta['out'],
           seconds=round(meta['sec'],3),extra=details,child=meta.get('child',''))
        for z in x['rows']:
            tag=z['method']
            if tag=='pf096_top':continue
            k=z['id'].split('/')[-1]
            assert tag in methods(engine)and z['id']==d.name+'/'+k and tag not in table[k]
            table[k][tag]=cells(z,truth[k])
    return table
columns='pair task number size stratum kind moved'.split()
def collect(partial):
    freeze()
    docs=read(DATA/'inputs.json')['titles']
    root=DATA/('provisional'if partial else'public')
    root.mkdir(exist_ok=True)
    systems=[m for t in tools for m in methods(t)]
    checks=defaultdict(dict)
    data=io.StringIO();w=csv.writer(data,lineterminator='\n')
    header=columns+[k+n for k in systems for n in ['','_near','_same_letters','_same_contents']]
    w.writerow(header)
    records=0
    for k,d in sorted(docs.items()):
        entry=DATA/'pairs'/k
        assert d['lock']==sha(entry/'lock.json')
        truth=read(entry/'truth.json')
        assert len(truth)==d['n']
        jobs=[t for t in tools if (DATA/'scores'/(k+'-'+t+'.json')).is_file()]
        if not partial:assert jobs==tools
        rows=runs(entry,truth,jobs,checks)
        for i,(key,gold)in enumerate(truth.items()):
            assert key=='case-%04d'%(i+1)
            meta=[k,d['series'],i+1,len(gold['before']),gold['stratum'],gold['kind'],
                  int(gold['page']!=gold['source'])if gold['kind']=='retained'else'']
            values=rows[key]
            if not partial:assert list(values)==systems or set(values)==set(systems)
            w.writerow(meta+[s for tag in systems for s in values.get(tag,['wait',0,0,0])])
            records+=1
    assert records==9117
    body=data.getvalue().encode()
    index=dict(systems=systems,modes={t:methods(t)for t in tools},scores=checks,n=records,
       proof=sha(DATA/'registration.json'),criteria=sha(DATA/'criteria.json'),matrix=digest(body),
       evaluator=sha(HERE/'manual_eval.py'),publisher=sha(Path(__file__)),complete=not partial)
    if partial:
        for f in ['results.csv','book.json']:assert not(root/f).is_symlink()
        (root/'results.csv').write_bytes(body);save(root/'book.json',index)
    else:
        pin(root/'results.csv',body)
        record(root/'book.json',index)
    print('staged',records,len(systems),len(body),digest(body),flush=True)
if __name__=='__main__':collect('preview'in sys.argv)
