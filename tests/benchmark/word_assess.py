"""Gate a spelling experiment against prior public papers and paired
controls. This check is made before scoring the proceedings. It does
not publish text, author names, file paths, or any PDF bytes."""
from pathlib import Path
import json,sys,re,hashlib
from collections import Counter
from acl_fetch import read,sha,dump,here
data=here/'word-development'
engines=['pf099','pfwordA','pfwordB']
def test():
    paired={};files={};synth={};goals={}
    for trial in ['englishA','englishB']:
        f=here/trial/'experiment.json'
        exp=read(f)
        if trial=='englishB':assert sha(f)=='8159544f2ca191ef65aa38fac19f3703e586fe00de08273fd135716b47b45f5c'
        else:assert sha(f)=='02ad9eba9a6847538494bea923874545415f7dba12b564d85cc2cfc10a24c019'
        assert exp['base']['qa']==sha(here/'test99.html')and exp['staged']['qa']==sha(here/trial/'qa/test.html')
        assert exp['staged']['original']==sha(here/trial/'dist/PageFerry.html')
        goals['pf099']=exp['base']['qa'];goals['pfword'+trial[-1]]=exp['staged']['qa']
        synth[trial]={}
        for scene,n in [('english_smoke',98),('english_compounds',142)]:
            f=here/trial/(scene+'.json')
            rows=read(f)
            files[trial+'/'+f.name]=sha(f)
            assert len(rows)==n and len({r['id']for r in rows})==n
            for row in rows:
                sig=scene+'/'+row['id']
                assert paired.setdefault(sig,row['old'])==row['old']
                for name,r in [(trial,row['now']),('base',row['old'])]:
                    group='positive'if row['mode']=='positive'else('compound'if scene=='english_compounds'else'negative')
                    if trial=='englishB'and name=='base':continue
                    batch=synth.setdefault(name,{}).setdefault(group,Counter())
                    assert (r['status']=='same')==r['written']
                    batch.update(n=1,on=int(r['written']),good=int(r['right'] and r['written']and group=='positive'))
    assert all(s['positive']['n']==40 and s['negative']['n']==58 and s['compound']['n']==142 for s in synth.values())
    return goals,synth,files
def evaluate(final):
    goals,synth,ss=test()
    dev=read(here/'extension/before.json')
    books={k:x for k,x in dev['books'].items()if x['n']}
    counts={};sessions={}
    for t in engines:
        plan=read(data/(t+'.json'))
        assert plan['program']==goals[t]and plan['script']==sha(here/'word_develop.py')
        assert plan['adapter']==sha(here/'match.mjs')and plan['score']==sha(here/'grade.py')
        assert set(plan['files'])==set(books)
        assert not counts or counts==plan['files']
        counts=plan['files']
    summaries={};rows=[]
    for k in sorted(books):
        if not all((data/'scores'/(k+'-'+t+'.json')).is_file()for t in engines):
            assert not final,k
            continue
        d=here/'extension/pairs'/k
        assert sha(d/'lock.json')==books[k]['receipt']
        lock=read(d/'lock.json')
        assert lock['personal']is False and lock['input_sha256']==counts[k]and sha(d/'truth.json')==lock['gold']
        obs={}
        for t in engines:
            fr=data/'scores'/(k+'-'+t+'.json')
            result=read(fr)
            path=data/'outputs'/t/k
            job=read(path/'run.json')
            assert job['input_sha256']==counts[k] and all(sha(path/file)==h for file,h in job['out'].items())
            assert bool(job['ok'])==(result['state']=='ok')and not sum(result['issues'].values())
            sessions[k+'/'+t]=dict(grade=sha(fr),receipt=sha(path/'run.json'),register=sha(data/(t+'.json')))
            obs[t]={r['id']:r for r in result['rows']if r['method']==t}
            assert len(obs[t])==books[k]['n']
        for id in sorted(obs['pf099']):
            primary=obs['pf099'][id]
            assert primary['positive']
            value=dict(key=id,ref=primary['truth'])
            for t in engines:
                r=obs[t][id];assert r['truth']==primary['truth']
                entry=summaries.setdefault(t,Counter())
                value[t]=[r['pred'],int(bool(r['body'])),int(r['result']=='failed')]
                entry.update(n=1,placed=int(bool(r['pred'])),exact=int(r['result']=='exact'),
                 note=int(r['result']=='exact'and r['body']),failed=int(r['result']=='failed'),
                 gain=int(r['result']=='exact'and primary['result']!='exact'),
                 loss=int(r['result']!='exact'and primary['result']=='exact'),
                 off=int(r['result']!='exact'and bool(r['pred'])))
            rows.append(value)
    print('eligibility check',len(rows),len(sessions)//3,flush=True)
    for k,v in summaries.items():print(k,dict(v))
    if not final:return
    assert len(rows)==1374 and len(sessions)==72*3
    ok=summaries['pfwordB']
    bad=synth['englishB']
    ready=bool(ok['placed']==ok['note'] and ok['gain'] and not(ok['loss']or ok['failed']or summaries['pf099']['failed']) and
        bad['positive']['on']==bad['positive']['good']>0 and bad['negative']['on']==bad['compound']['on']==0)
    checksum=record('paired.json',rows)
    v=dict(app=goals['pfwordB'],qa=goals,script=sha(Path(__file__)),raw=checksum,scope=sha(here/'extension/before.json'),inputs=sessions,
          evidence=ss,artificial=synth,results=summaries,settled=True,eligible=ready)
    print('ready',ready,record('assessment.json',v))
def record(name,value):
    dest=data/name;raw=dump(value)
    assert dest.resolve()==dest
    if not dest.exists():
        with dest.open('xb')as f:f.write(raw)
    assert dest.read_bytes()==raw
    return sha(raw)
if __name__=='__main__':evaluate('--seal'in sys.argv)
