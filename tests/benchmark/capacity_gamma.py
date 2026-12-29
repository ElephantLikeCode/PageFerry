"""Full manual only. Extend the local guest's 180 s polling allowance
to 40 minutes. No changes to the Gamma service, import or relocation."""
from run import *
from gamma_review import Client,role
def main():
    (d,files,sigs),=available('full')
    out=DATA/'outputs/gamma_long'/d.name
    out.mkdir(parents=True,exist_ok=True)
    if (out/'run.json').is_file():return
    start=time.monotonic()
    row=dict(input_sha256=sigs,tool='gamma_long',key=d.name)
    try:
        client=Client()
        page=client.api('/pages','POST',{'title':'Public PDF capacity check'})['id']
        base='/pages/'+page
        def attach(pdf,method):
            up=client.api('/uploads','POST',pdf=pdf)
            spec={k:up[k]for k in ('doc_id','source_url')}
            return up['doc_id'],client.api(base+'/attachment',method,{**spec,'original_filename':pdf.name})
        old_id,_=attach(files[0],'POST')
        client.api('/import/pdf-annotations','POST',{'block_id':page,'doc_id':old_id})
        _,doc=attach(files[1],'PUT')
        if doc.get('relocation_error'):raise RuntimeError('relocation_failed')
        job=doc.get('job');began=time.monotonic();n=0
        if job:
            while job.get('state','running')in {'running','pending','queued','stopping','waiting'}:
                if n%15==0:print(int(time.monotonic()-began),job.get('state','running'),flush=True)
                if time.monotonic()-began>2400:raise TimeoutError('timeout')
                n+=1;time.sleep(4)
                job=client.api('/jobs/'+job['id'])
            if job.get('error')or job.get('state')not in {'done','success','succeeded','completed','finished'}:
                raise RuntimeError('relocation_incomplete')
        row.update(job_sec=round(time.monotonic()-began,2))
        flags=[dict(note=b['content'].strip(),status=role(b['properties']['pdf_position'])) for b in client.tree()]
        client.export(out/'raw.pdf')
        row.update(ok=True,n=len(flags))
        save(out/'flags.json',flags)
    except Exception as e:
        row.update(ok=False,problem=type(e).__name__)
    row.update(out={k:sha(out/k)for k in ('raw.pdf','flags.json')if (out/k).exists()},sec=round(time.monotonic()-start,2))
    assert [sha(f)for f in files]==sigs
    print('finished',row['ok'],row.get('problem',''),row['sec'],row.get('n'),flush=True)
    save(out/'run.json',row)
if __name__=='__main__':main()
