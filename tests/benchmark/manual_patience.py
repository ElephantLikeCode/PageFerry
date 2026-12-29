"""Secondary run of every Gamma book stopped by the client polling
deadline. Only change the client wait from 180 seconds to 1,500 with
one poll every two seconds. Unchanged method, scorer, data and server.
One bounded session per group. Only execute after original attempts.
"""
from pathlib import Path
import os,sys
if Path(os.environ['PF_LAB']).name=='python-chapters':
    import chapter_trial
else:import manual_guard
import manual_trial as runner, manual_eval as grader, manual_collate as publisher
from manual_trial import *
from manual_fetch import digest
import csv,io
from collections import defaultdict
dest=DATA/'long-wait'
assert DATA.name in ('python-chapters','python-manuals')
def lock():
    freeze()
    cases={}
    for g in groups:
        for d,files,x in available(g):
            for t in tools:
                o=DATA/'outputs'/t/d.name/'run.json'
                rec=read(o)
                assert rec['input_sha256']==x and rec['tool']==t
                if t!='gamma'or rec.get('error')!='TimeoutError':continue
                assert not rec['ok']and not rec.get('pause')
                cases[t+'/'+d.name]=dict(receipt=sha(o),group=g)
    pin(dest/'registration.json',(DATA/'registration.json').read_bytes())
    plan=dict(method='TimeoutError',original=180,extended=1500,sampling=2,parent=sha(DATA/'registration.json'),initial=cases,
           adapter=sha(Path(__file__)),base=sha(Path(gamma_local.__file__)),grader=sha(HERE/'manual_eval.py'))
    record(dest/'plan.json',plan)
    return cases
import gamma_local
from gamma_review import Client
from time import monotonic,sleep
class PatientClient(Client):
    def replace(self,key,old,new):
        page=self.api("/pages","POST",{"title":"PageFerry test "+key})["id"]
        root="/pages/"+page
        def attach(pdf,method):
            up=self.api("/uploads","POST",pdf=pdf)
            spec={k:up[k] for k in ("doc_id","source_url")}
            return up["doc_id"],self.api(root+"/attachment",method,{**spec,"original_filename":pdf.name})
        old_id,_=attach(old,"POST")
        self.api("/import/pdf-annotations","POST",{"block_id":page,"doc_id":old_id})
        _,doc=attach(new,"PUT")
        if doc.get("relocation_error"):
            raise RuntimeError("The server reported a relocation error")
        job=doc.get("job")
        if job:
            deadline=monotonic()+1500
            while job.get("state","running") in {"running","pending","queued","stopping","waiting"}:
                if monotonic()>deadline:raise TimeoutError("Gamma job failed to finish")
                sleep(2)
                job=self.api("/jobs/"+job["id"])
            if job.get("error") or job.get("state") not in {"done","success","succeeded","completed","finished"}:
                raise RuntimeError("Relocation did not complete")
        blocks=[self.api("/blocks/"+page+"/subtree")["block"]]
        flags={}
        while blocks:
            b=blocks.pop()
            blocks.extend(b.get("children",[]))
            p=b.get("properties",{}).get("pdf_position")
            if p:flags[len(flags) if key=="desk" else b["content"]]="lost" if p.get("lost") else "approx" if p.get("approx") else "plain"
        exported=self.api(root+"/export-pdf")
        if not isinstance(exported,bytes):raise RuntimeError("Expected a PDF export")
        pdf=gamma_local.dest/(key+".pdf")
        pdf.write_bytes(exported)
        with fitz.open(pdf) as out,fitz.open(new) as blank:
            assert [p.get_text() for p in blank]==[p.get_text() for p in out]
        return pdf,flags


def main():
    import inspect
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    orig=inspect.getsource(gamma_local.LocalGamma.replace).strip()
    fresh=inspect.getsource(PatientClient.replace).strip()
    assert fresh==orig.replace('monotonic()+180','monotonic()+1500').replace('sleep(.4)','sleep(2)').replace('pdf=dest/','pdf=gamma_local.dest/')
    cases=lock()
    print('eligible',len(cases),flush=True)
    if sys.argv[1]=='register':return
    assert sys.argv[1]=='run'and runner.api is None
    assert '--experimental-strip-types'in os.environ.get('NODE_OPTIONS','')
    checks=defaultdict(dict)
    grid=io.StringIO()
    w=csv.writer(grid,lineterminator='\n')
    w.writerow(['pair','number','method','status','near','same_letters','same_contents'])
    count=0
    (dest/'scores').mkdir(exist_ok=True)
    for i,info in sorted(cases.items()):
        t,k=i.split('/')
        [(d,files,x)]=list(available(info['group'],k))
        out=dest/'outputs'/t/k
        out.mkdir(exist_ok=True,parents=True)
        receipt=out/'run.json'
        if not receipt.exists():
            subprocess.run([sys.executable,HERE/'ramcheck.py','4700'if k.startswith('m23')else'4070','20000'],check=True,stdout=subprocess.DEVNULL)
            assert not list(out.iterdir())
            start=time.monotonic()
            if runner.api is None:
                print('guest',int(time.time()),flush=True)
                runner.api=PatientClient()
            status=runner.local_gamma(files,k,out)
            if 'pause'in status:raise SystemExit(8)
            files_={v.name:sha(v)for v in out.iterdir()if v.is_file()and v.suffix in ('.pdf','.json')}
            assert [sha(f)for f in files]==x
            record(receipt,dict(tool=t,key=k,sec=round(time.monotonic()-start,2),out=files_,input_sha256=x,**status))
        grader.DATA=publisher.DATA=grader.judge.DATA=dest
        if t=='pf096':pin(dest/'test96.html',(DATA/'test96.html').read_bytes())
        sig=grader.check(d,t)
        with fitz.open(files[1])as b:z=grader.positions(d,files,t,b,{})
        z.update(registration=sha(DATA/'registration.json'),receipt=sig,grader=sha(HERE/'manual_eval.py'))
        record(dest/'scores'/(k+'-'+t+'.json'),z)
        truth=read(d/'truth.json')
        cells=publisher.runs(d,truth,[t],checks)
        for n,key in enumerate(truth):
            for name in publisher.methods(t):
                w.writerow([k,n+1,name]+cells[key][name])
                count+=1
        fitz.TOOLS.store_shrink(92);gc.collect()
        print(i,count,read(receipt)['ok'],read(receipt).get('error',''),flush=True)
    body=grid.getvalue().encode()
    pin(dest/'results.csv',body)
    record(dest/'book.json',dict(plan=sha(dest/'plan.json'),scores=checks,n=count,matrix=digest(body)))

if __name__=='__main__':main()
