"""Retest both original refused exports in a sealed build via file controls."""
from retry_reader import run as direct
from retry_reverse import run as reverse
from plate_study import *
def main(code):
    assert code.isdecimal()and 89<=int(code)<100
    study=check()
    jobs={};files={}
    build='v0'+code+'.html'
    version=sha((r/build).read_bytes())
    assert version==read(r/('build'+code+'.json'))['app']
    sources=['check_view.py','check_view.mjs','retry_reader.py','retry_reverse.py','plate_study.py','plate_compare.py']
    recorded={}
    for k,mode in [('n012','reverse'),('n109','direct')]:
        meta=study[k]
        data=base/mode/(k+'.measurement')
        before=read(data)
        assert before['claimed']and not before['returned']
        files[k]=[sha(p.read_bytes())for p in pair(k,meta,mode)]
        jobs['proof'+code+mode]=dict(pairs=[k],kind=mode,ui=True,version=version,build=build)
        recorded[k]=sha(data.read_bytes())
    plan=dict(jobs=jobs,files=files,original=recorded,study=sha((base/'arch.json').read_bytes()),
              code={p:sha((r/p).read_bytes())for p in sources})
    path=base/('check-view'+code+'.json')
    if not path.exists():assert not any((base/k).exists()for k in jobs)
    fixed(path,plan)
    print('saved',sha(path.read_bytes()),flush=True)
    details={}
    for name,j in jobs.items():
        k=j['pairs'][0];file=base/name/(k+'.json')
        if not file.exists():
            t=time.monotonic()
            subprocess.run([sys.executable,r/'ramcheck.py','3960','30500'],check=True,stdout=subprocess.DEVNULL)
            issue=''
            try:
                proc=subprocess.run(['node',r/'check_view.mjs',name,k,code],capture_output=True,timeout=720)
                (base/(name+'.txt')).write_bytes(proc.stdout+b'\n'+proc.stderr)
                if proc.returncode:issue='noResult'
            except subprocess.TimeoutExpired:issue='timeout'
            if issue and not file.exists():
                file.parent.mkdir(exist_ok=True)
                assert not file.with_suffix('.pdf').exists()
                fixed(file,dict(rows=[],inputs=files[k],err='runner',runner=issue,app=version,output=None,ms=round((time.monotonic()-t)*1000)))
        inspect=direct if j['kind']=='direct'else reverse
        value=inspect(plan,name,k)
        details[name]={k:value}
    fixed(base/('check-view'+code+'-scores.json'),dict(lock=sha(path.read_bytes()),results=details))
if __name__=='__main__':main(sys.argv[1])
