"""Full repeat of the 42 fixed chart and reader files after the frame veto.
Separate output and lock, same raw geometry and readback code.
"""
from plate_packets import *
from plate_review import notes,chart_rows
def begin():
    spec,jobs,fp=info()
    api=Path('qa/PageFerry-Guard.html')
    assert checksummed(api)=='5b618b7a44c789b1d8271acffc0abe9d2c8402f24ad797395299c2c92aab7915'
    assert checksummed(Path('dist/PageFerry-Guard.html'))=='539d98a5ed0e44a4574accc84bd3f248ad8bf297ae0550a859da23cc11a89b90'
    reg=dict(roster=fp,app=checksummed(api),source={k:checksummed(base/k)for k in
         ['guard_charts.py','guard_demo.mjs','plate_browser.mjs','plate_review.py','plate_packets.py']})
    code=pin(work/'frame-plan.json',reg)
    return spec,jobs,fp,api,reg,code
def run_guard():
    spec,jobs,fp,api,reg,code=begin();records={}
    for k in sorted(jobs,key=lambda k:(not k.startswith('log-'),k)):
        m=jobs[k];pair=actual_files(k,m)
        notebook=spec['jobs'][k]['material']=='notes'
        path=work/'exports/guard'/k
        receipt=path/'run.json'
        rated=work/'verified/guard'/(k+'.json')
        if not receipt.exists():
            subprocess.run([sys.executable,base/'ramcheck.py','4030','34600'],check=True,stdout=subprocess.DEVNULL)
            path.mkdir(parents=True,exist_ok=True)
            assert path.resolve()==path and not list(path.iterdir())
            clock=time.monotonic()
            row=dict(method='guard',roster=fp,plan=code,inputs=m['inputs'],output={})
            try:
                args=['node',base/'guard_demo.mjs',*pair,path]if notebook else ['node',base/'plate_browser.mjs',api,*pair,path]
                with(path/'run.log').open('xb')as log:subprocess.run(args,stdout=log,stderr=subprocess.STDOUT,timeout=420,check=True)
                q=load(path/'browser.json')
                assert q['app']==reg['app']and q['inputs']==m['inputs']
                row['hash']=checksummed(path/'browser.json')
                if notebook:
                    row['output']=q['output']
                    if q.get('zoteroFailure')or q.get('standardFailure'):raise ValueError('writer')
                elif (path/'raw.pdf').is_file():row['output']['raw']=q['exported']
                row['ok']=True
            except Exception as e:row.update(ok=False,failure=type(e).__name__)
            row['seconds']=round(time.monotonic()-clock,2)
            pin(receipt,row)
        r=load(receipt)
        assert r['plan']==code and r['inputs']==m['inputs']
        assert all(checksummed(path/(part+'.pdf'))==h for part,h in r['output'].items())
        if not rated.exists():
            rec={'run':r}
            for t in (['standard','zotero']if notebook else['raw']):
                f=path/(t+'.pdf')if t in r['output']and r['ok']else None
                status='failed'if not r['ok']else'ok'if f else'empty'
                args=(pair,m)if notebook else(pair,k,m,spec['jobs'][k]['scene'])
                fn=notes if notebook else chart_rows
                try:v=fn(*args,f)
                except Exception:
                    if not f:raise
                    status='read-failed'
                    v=fn(*args,None)
                rec[t]=dict(status=status,**v)
            pin(rated,rec)
        item=records[k]=load(rated)
        assert item['run']==r
        one=item['zotero']if notebook else item['raw']
        ref=one['worker']['counts']if notebook else one['counts']
        print('guard',k,one['status'],ref['complete'],ref['at'],ref['extra'],flush=True)
    print('verified',pin(work/'guard.json',dict(plan=reg,results={'guard':records})))
if __name__=='__main__':run_guard()
