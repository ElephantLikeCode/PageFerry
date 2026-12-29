"""Isolated five-case activation check for the type-stripping flag.
Do not replace any initial run or error. Use the same source and gold
files and call the original engine and grader unmodified.
"""
import manual_guard, manual_trial as runner, manual_eval as judge, manual_collate as publisher
from manual_trial import *
from manual_fetch import digest
import csv,io
from collections import defaultdict
assert DATA==HERE/'python-manuals'
task='hypothesis'
outdir=DATA/'activation'
ids=['m0%dletter'%i for i in range(1,6)]
def lock():
    freeze()
    original={}
    for k in ids:
        folder=DATA/'outputs'/task/k
        rec=read(folder/'run.json')
        assert rec['error']=='RuntimeError'and rec['detail']=='selector exit 1'and not rec['ok']
        assert b'ERR_UNKNOWN_FILE_EXTENSION'in (folder/'run.log').read_bytes()
        assert b'core.ts'in (folder/'run.log').read_bytes()
        original[k]=dict(receipt=sha(folder/'run.json'),log=sha(folder/'run.log'))
    pin(outdir/'registration.json',(DATA/'registration.json').read_bytes())
    p=dict(application=task,initial=original,adapter=sha(Path(__file__)),grader=sha(HERE/'manual_eval.py'),
           parent=sha(DATA/'registration.json'),option='--experimental-strip-types')
    record(outdir/'plan.json',p)
    return p
def run():
    plan=lock()
    assert os.environ['NODE_OPTIONS']==plan['option']
    header=publisher.columns+[t+p for t in ['hypothesis','quote']for p in ['','_near','_same_letters','_same_contents']]
    stats=defaultdict(dict)
    grid=io.StringIO()
    w=csv.writer(grid,lineterminator='\n')
    w.writerow(header)
    n=0
    (outdir/'scores').mkdir(exist_ok=True)
    for k in ids:
        [(d,files,x)]=list(available('letter',k))
        out=outdir/'outputs'/task/k
        out.mkdir(exist_ok=True,parents=True)
        receipt=out/'run.json'
        assert x==read(DATA/'outputs'/task/k/'run.json')['input_sha256']
        if not receipt.exists():
            subprocess.run([sys.executable,HERE/'ramcheck.py','4070','11000'],check=True,stdout=subprocess.DEVNULL)
            start=time.monotonic()
            try:status=dict(ok=True,**runner.work(d,task,files,x,out,'letter'))
            except Exception as e:status=dict(ok=False,error=type(e).__name__,detail=str(e)[:180])
            files_={v.name:sha(v)for v in out.iterdir()if v.is_file()and v.suffix in ('.pdf','.json')}
            assert [sha(f)for f in files]==x
            record(receipt,dict(tool=task,key=k,sec=round(time.monotonic()-start,2),out=files_,input_sha256=x,**status))
        judge.DATA=publisher.DATA=outdir
        sig=judge.check(d,task)
        with fitz.open(files[1])as b:z=judge.positions(d,files,task,b,{})
        z.update(registration=plan['parent'],receipt=sig,grader=plan['grader'])
        record(outdir/'scores'/(k+'-'+task+'.json'),z)
        truth=read(d/'truth.json')
        cells=publisher.runs(d,truth,[task],stats)
        for i,(key,gold)in enumerate(truth.items()):
            vals=[k,'letter',i+1,len(gold['before']),gold['stratum'],gold['kind'],
                  int(gold['page']!=gold['source'])if gold['kind']=='retained'else'']
            w.writerow(vals+cells[key]['hypothesis']+cells[key]['quote'])
            n+=1
        print(k,n,read(receipt)['ok'],flush=True)
    body=grid.getvalue().encode()
    pin(outdir/'results.csv',body)
    record(outdir/'book.json',dict(plan=sha(outdir/'plan.json'),scores=stats,n=n,matrix=digest(body)))
if __name__=='__main__':run()
