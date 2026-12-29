"""Independent runs for repeated-target conflicts in the Zotero battery.
Preserve every original 409 and do not change either server or importer.
Use two separate new workspaces on the same local service, paced within
the observed server limit. Stop on a refusal. Re-evaluate the three new
attempts with the original reader."""
import zotero_score as z
from zotero_survey import *
import gamma_local
from gamma_control import RecordedClient
isolated=root/'different-workspace'
parts=[['dual','z05'],['z06']]
def plan():
    spec,lock,jobs=release()
    first=load(root/'results.json')
    assert first['study']==lock
    errors={k:c['attempt'].get('failure')for k,c in first['scores']['gamma'].items() if not c['attempt']['success']}
    assert errors==dict(dual='http409',z05='http409',z06='http409')
    repeated={k:[m for m,v in jobs.items()if m<k and v['inputs'][1]==jobs[k]['inputs'][1]]for k in jobs}
    assert {k for k,m in repeated.items()if m}==set(errors)
    stamp=pin(isolated/'plan.json',dict(earlier=checksummed(root/'results.json'),study=lock,
        groups=parts,code=checksummed(Path(__file__)),score=checksummed(base/'zotero_score.py'),repeated=repeated))
    return lock,jobs,stamp
def run_fresh():
    lock,jobs,proof=plan()
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    assert not(isolated/'pause').exists()
    for i,keys in enumerate(parts):
        assert len(set(jobs[k]['inputs'][1]for k in keys))==len(keys)
        client=None
        for k in keys:
            box=isolated/k
            if(box/'run.json').exists():continue
            r=jobs[k];a,b=(stage/r[x]for x in ('source','target'))
            assert r['inputs']==[checksummed(a),checksummed(b)]
            subprocess.run([sys.executable,base/'ramcheck.py','3520','28000'],check=True,stdout=subprocess.DEVNULL)
            box.mkdir(parents=True,exist_ok=True)
            assert not list(box.iterdir())and box.resolve()==box
            t=time.monotonic()
            entry=dict(study=lock,inputs=r['inputs'],mode='gamma',success=False,output={},extra=proof,group=i)
            try:
                if client is None:client=RecordedClient()
                gamma_local.dest=box
                client.replace('raw',a,b)
                entry['gamma']=dict(blocks=len(client.tree()))
                if(box/'raw.pdf').exists():entry['output']['gamma']=checksummed(box/'raw.pdf')
                entry['success']=True
            except urllib.error.HTTPError as e:
                if e.code in (429,403):
                    pin(isolated/'pause',dict(code=e.code,retry=e.headers.get('Retry-After')))
                    raise
                entry['failure']='http'+str(e.code)
            except Exception as e:entry['failure']=type(e).__name__
            entry['seconds']=round(time.monotonic()-t,2)
            pin(box/'run.json',entry)
            print(k,entry.get('failure','ok'),entry['seconds'],flush=True)
def check():
    z.lock,jobs,tag=plan()
    checked={}
    for k in sum(parts,[]):
        folder=isolated/k
        dest=folder/'exam.json'
        assert load(folder/'run.json')['extra']==tag
        if not dest.is_file():
            subprocess.run([sys.executable,base/'ramcheck.py','3790','28000'],check=True,stdout=subprocess.DEVNULL)
            pin(dest,z.verify(root,'gamma',k,jobs[k],folder,z.source(k,jobs[k])))
        value=load(dest)
        assert value['attempt']==load(folder/'run.json')
        checked[k]=value
        v=value['copies']['gamma']
        print(k,v['state'],v['pdfSlots']['counts']['at'],v['readSlots']['counts']['at'],v['readSlots']['counts']['complete'],flush=True)
    print('verified',pin(isolated/'checked.json',dict(inputs=tag,scores=checked)))
if __name__=='__main__':
    if sys.argv[1]=='run':run_fresh()
    elif sys.argv[1]=='check':check()
    else:print(plan()[2])
