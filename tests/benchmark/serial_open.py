"""Follow-up on the 12 original public excerpts. This series has seen the
material. Never include its gain in the fresh-title comparison. Write all
new files in an independent directory. Use the same reader and references."""
from pathlib import Path
import os,sys,collections,io,csv,subprocess,gc,fitz
import acl_fetch
from acl_fetch import here,read,sha,pin
base=acl_fetch.base=here/'serial-open'
assert base==Path(os.environ['PF_LAB']).resolve()
origin=here/'annual'
import run,grade
assert run.DATA==grade.DATA==base
app=Path('qa/PageFerry-Series.html')
def available(g,limit=''):
    assert g=='hold'
    assert sha(origin/'registration.json')=='22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814'
    for k,v in read(origin/'registration.json')['books'].items():
        if limit and k!=limit:continue
        d=origin/'pairs'/k;inputs=[d/'old.pdf',d/'new.pdf']
        assert v==sha(d/'lock.json')
        info=read(d/'lock.json')
        assert info['gold']==sha(d/'truth.json') and info['personal']is False
        assert [sha(p)for p in inputs]==info['input_sha256']
        yield d,inputs,info['input_sha256']
def main():
    run.available=available
    old={d.name:sha(origin/'measure/pfproof'/(d.name+'.json'))for d,*_ in available('hold')}
    lab=pin(base/'before.json',dict(original=sha(origin/'registration.json'),records=old,app=sha(app),
        tools={p:sha(here/p)for p in ['grade.py','run.py','match.mjs','serial_open.py']}))
    os.environ['PF_TEST']=str(app.resolve())
    pairs={};n=collections.Counter()
    for d,f,ids in available('hold'):
        k=d.name;session=base/'outputs/pfseries'/k/'run.json'
        if not session.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','4070','4800'],check=True,stdout=subprocess.DEVNULL)
            run.run(['pfseries'],'hold',k)
        done=read(session);assert done['input_sha256']==ids
        if done['ok']:assert done['qa']==sha(app)
        with fitz.open(f[1])as doc:r=grade.grade_one(d,'pfseries',doc,{})
        prior=read(origin/'measure/pfproof'/(k+'.json'))
        first={(q['id'],q['method'][7:]):q for q in prior['data']}
        assert len(first)==len(r['rows'])
        roll=[]
        for v in r['rows']:
            mode=v['method'][8:]
            p=first.pop((v['id'],mode))
            want=p['truth']
            assert (want or 'abstain')==v['truth']
            real=v['result'] if v['result']!='unsafe'else'placed_unknown'
            result=[v['id'],mode,v['kind'],want,p['prediction'],p['result'],v['pred'],real,int(v['near']),int(v['n']==1 and v['body'])]
            if not mode:n[(v['kind'],p['result'],real)]+=1
            roll.append(result)
        assert not first
        pairs[k]=dict(ok=done['ok'],issues=r['issues'],session=sha(session),rows=roll)
        gc.collect();fitz.TOOLS.store_shrink(86)
        print(k,done['ok'],len(roll),flush=True)
    print('original',pin(base/'after.json',dict(study=lab,checks=pairs)),n)
if __name__=='__main__':main()
