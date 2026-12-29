"""Longer budget sensitivity replay, separate from the declared time-limited result."""
from run import *
from concurrent.futures import ThreadPoolExecutor
def extend(d):
    root=DATA/'outputs/pdfanno-long'/d.name
    root.mkdir(parents=True,exist_ok=True)
    rec=root/'run.json'
    if rec.exists():return
    a=read(d/'lock.json')
    sig=a['input_sha256']
    files=[d/'old.pdf',d/'new.pdf']
    assert a['group']in ('paper','edition','bilingual')and not a['personal'] and [sha(f)for f in files]==sig
    row=dict(tool='pdfanno',input_sha256=sig,key=d.name)
    start=time.monotonic()
    try:
        result=subprocess.run([sys.executable,'-c','from pdfanno.cli import app;app()','diff',*files,'--json'],capture_output=True,timeout=1500,cwd=root,env=environment())
        val=json.loads(result.stdout.decode('utf8'))
        assert isinstance(val['results'],list)
        save(root/'positions.json',val)
        row['ok']=True
    except Exception as e:row.update(ok=False,error=type(e).__name__)
    row.update(sec=round(time.monotonic()-start,2),out={f.name:sha(f)for f in root.glob("positions.json")})
    save(rec,row)
    print(d.name,row['ok'],row['sec'],flush=True)
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=2)as ex:
        jobs=[ex.submit(extend,f.parent)for f in (DATA/'pairs').glob('*/lock.json')if f.parent.name in sys.argv[1:]]
        for job in jobs:job.result()
