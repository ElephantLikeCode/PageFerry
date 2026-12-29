"""Independent location grades on separately serialized pages."""
from chapter_trial import *
from manual_collate import *
import manual_eval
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
    assert records==2913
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
if __name__=='__main__':
    manual_eval.grade(False,True)
    collect('preview'in sys.argv)
