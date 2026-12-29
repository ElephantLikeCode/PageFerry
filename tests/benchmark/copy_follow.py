"""Post-development recheck of public native PDF transfers. No label access during transfer."""
from copy_count import *
import time,os
def register(code):
    assert code.isdecimal()and 89<=int(code)<=99
    stage=base/('after'+code)
    path=here/('test'+code+'.html')
    assert signature(path)==read(here/('build'+code+'.json'))['test']
    files=['copy_follow.py','copy_follow.txt','copy_count.py','copy_grade.py','copy_runner.py','match.mjs']
    jobs={s:ready(s)for s in ('native','edition')}
    info=dict(panels={s:signature(base/s/'registered.json')for s in jobs},
        version=code,reader=signature(path),code={k:signature(here/k)for k in files},trials=3)
    if not(stage/'pinned.json').exists():assert not list(stage.glob('*/*/*/run.json'))
    save(stage/'pinned.json',info)
    print('registered',code,signature(stage/'pinned.json'),flush=True)
    return stage,jobs,info
def capture(folder,j,code):
    name='pf0'+code
    files=pair(j)
    if not(folder/'run.json').exists():
        folder.mkdir(exist_ok=True,parents=True)
        assert not list(folder.glob('*.pdf'))
        subprocess.run([sys.executable,here/'ramcheck.py','3700','39800'],check=True,stdout=subprocess.DEVNULL)
        os.environ['PF_TEST']=str(here/('test'+code+'.html'))
        status='ok'
        t=time.monotonic()
        try:result=runpf(name,files,j['inputs'],folder)
        except Exception as e:status=type(e).__name__;result={}
        seconds=round(time.monotonic()-t,2)
        assert pair(j)==files
        pdf={f.name:signature(f)for f in folder.glob('*.pdf')}
        log=folder/'positions.json'
        reason=dict(Counter((z['reason']or'other')for z in read(log)))if log.is_file()else{}
        save(folder/'run.json',dict(inputs=j['inputs'],method=name,files=pdf,seconds=seconds,status=status,
            reasons=reason,exit=result.get('exit')))
    return check(folder,j,name)
def judge(scope,key,j,folder,code,log):
    p=folder/'summary.json'
    if not p.exists():
        src,dst=pair(j)
        with fitz.open(src)as a,fitz.open(dst)as b:
            truth=identity(j,a,b)
            rec={'mode':j['mode'],'source':j['source'],'inspect':j['inspect'],'n':j['n'],'truth':truth.stat}
            rec['rows']=add(scope,'pf0'+code,j,key,folder,log,b,truth)
            rec['reasons']=log['reasons']
            save(p,rec)
    z=read(p);row=z['rows']['pf0'+code]
    assert row['run']==signature(folder/'run.json')and row['file']==log['files'].get('raw.pdf')
    print(folder.parent.name,key,row['status'],row['provided'],sum(row['accept'].values()),sum(row['visible'].values()),
          sum(row['copied'].values()),row['other'],flush=True)
    fitz.TOOLS.store_shrink(98);gc.collect()
    return z
def main(code,task):
    stage,jobs,pin=register(code)
    if task=='lock':return
    assert task in ('run','finish')
    totals={}
    for i in range(pin['trials']):
        runid='pass'+str(i+1)
        totals[runid]={}
        for scope in ('native','edition'):
            # Leave the single designated training file until the end
            # of each native pass. Rotate order on repeat runs.
            keys=[]
            for train in [False,True]:
                group=sorted(k for k in jobs[scope]if jobs[scope][k]['inspect']==train)
                keys+=group[i:]+group[:i]
            items={}
            for k in keys:
                j=jobs[scope][k];folder=stage/scope/runid/k
                if task=='finish':assert (folder/'summary.json').is_file()
                record=capture(folder,j,code)
                items[k]=judge(scope,k,j,folder,code,record)
            totals[runid][scope]=items
            save(stage/(scope+'-'+runid+'.json'),dict(items=items,
                reference=signature(stage/'pinned.json'),summary=brief(items)))
    assert register(code)[2]==pin
    save(stage/'results.json',dict(items=totals,lock=signature(stage/'pinned.json')))
    print('done',code,signature(stage/'results.json'),flush=True)
if __name__=='__main__':main(*sys.argv[1:])
