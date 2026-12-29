"""Recheck the largest scans in the standalone UI without base64 transport.
Exploratory supplement only. Errors from the registered harness stay on record.
Use PF_LAB pointing at press, bindery or scans. Purely public synthetic marks.
"""
from run import *
import scan_score as scoring
def direct(ver,mode='run'):
    assert ver in ('66','68','69','70','71','72','73','74')
    base=DATA.parent
    assert DATA.name in ('press','scans','bindery','searchable')
    key='pf0'+ver
    app=base/('v0'+ver+'.html')
    source=base/('image'+ver+'-'+DATA.name) if ver in ('69','70')and DATA.name in ('press','scans')else DATA
    after=base/('picker-'+DATA.name)
    scoring.DATA=after
    scoring.apps={}
    observed={}
    for path in sorted((DATA/'pairs').glob('*/new.pdf')):
        d=path.parent; label=d.name
        lock=read(d/'lock.json')
        assert lock['personal']is False and re.fullmatch(r'[a-z]{2}[0-9]{2}-[a-z]+',label)
        if not lock['n']:continue
        files=[d/'old.pdf',path]
        record=source/'outputs'/key/label/'run.json'
        original=read(record)if record.is_file()else{}
        if not original and mode=='run':continue
        if original and original.get('ok')and max(p.stat().st_size for p in files)<49*1024*1024:continue
        if not original and max(p.stat().st_size for p in files)<49*1024*1024:continue
        assert lock['input_sha256']==[sha(p)for p in files]
        if original:assert original['input_sha256']==lock['input_sha256']
        pin=dict(input_sha256=lock['input_sha256'],answer=sha(d/'truth.json'),app=sha(app),
                 browser=sha(HERE/'using_files.mjs'),runner=sha(HERE/'using_files.py'),size=max(p.stat().st_size for p in files))
        dest=after/'outputs'/key/label
        dest.mkdir(exist_ok=True,parents=True)
        f=dest/'run.json'
        if not f.is_file():
            if mode=='verify':raise RuntimeError('not ready')
            subprocess.run([sys.executable,HERE/'ramcheck.py','5080','9450'],check=True)
            start=time.monotonic()
            info=pin.copy()
            try:
                cmd=['node',HERE/'using_files.mjs',app,*files,dest]
                proc=subprocess.run(cmd,capture_output=True,timeout=360)
                (dest/'run.log').write_bytes(proc.stdout+proc.stderr)
                info.update(ok=proc.returncode==0)
                if not info['ok']:info['error']='exit'
            except subprocess.TimeoutExpired:info.update(ok=False,error='timeout')
            info.update(sec=round(time.monotonic()-start,2),out={p.name:sha(p)for p in dest.iterdir()if p.name in ['raw.pdf','interaction.json']})
            save(f,info)
        item=read(f)
        assert all(item[k]==v for k,v in pin.items())
        rows,meta=scoring.classify(key,d,read(d/'truth.json'))
        if item['ok']:
            activity=read(dest/'interaction.json')
            assert activity['events']==[]and not activity['confirmed']
            assert activity['auto']==sum(r['placed']for r in rows)
        seen=observed[label]=dict(n=len(rows),record=sha(f),source=sha(record)if original else None,plan=pin,check=meta,
           count={k:sum(r[k]for r in rows)for k in ['eligible','exact','mismatch','unsafe','placed','author','paint','body']})
        print(label,key,meta['ok'],seen['count'],meta['changedBase'],flush=True)
    if observed:
        file=after/(key+'.json')
        if mode=='verify':assert read(file)==observed
        else:save(file,observed)
if __name__=='__main__':direct(*sys.argv[1:])
