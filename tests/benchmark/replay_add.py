"""Exploratory re-evaluation. Input-only permissions match each earlier preregistration.

All earlier trials, including inconclusive tools and missing downloads, remain
in the primary comparison. This script does not edit the previous tables.
"""
import run,os,sys
from pathlib import Path
from run import DATA,sha,read,save,HERE
if DATA.name=='final50':import final50_gate
else:assert DATA.name=='fresh'
import grade,variants_current as versions
from ledger_full import write,metric,paired,dump_details
tools=['pf068']if DATA.name=='final50'else['pf066','pf068']
builds={'test68.html':'08738b25a8952bf7bad5707761b40dd50070fcd08cbf42efea83b3b10451a60c','test66.html':'512f4e841bd57ee7974f518f04498713be8dcafa33014f971e3a0cc743beb098'}
def main():
    trial=read(DATA/'registration.json')
    assert all(sha(DATA/f)==v for f,v in builds.items())
    keys={d.name:sha(d/'lock.json')for d,_,_ in run.available('hold')}
    assert keys==trial['books']
    pins=DATA/'replay-before.json'
    code={k:sha(HERE/k)for k in ['run.py','match.mjs','grade.py','variants_current.py','replay_add.py']}
    prior=DATA/'ledger'
    assert read(prior/'verified.json')['complete']
    note=dict(apps=builds,code=code,tools=tools,keys=keys,prior=sha(prior/'tables.json'),earlier=sha(DATA/'registration.json'))
    if pins.exists():assert read(pins)==note
    else:
        assert all(not(DATA/'outputs'/k).exists()for k in tools)
        save(pins,note)
    print('replay',DATA.name,len(keys),sha(pins),flush=True)
    if sys.argv[1]=='prepare':return
    for tool in tools:
        harness=DATA/('test'+tool[3:]+'.html')
        os.environ['PF_TEST']=str(harness)
        for d,files,sigs in run.available('hold'):
            if not(DATA/'outputs'/tool/d.name/'run.json').exists():
                run.subprocess.run([sys.executable,HERE/'ramcheck.py','3770','10660'],check=True,stdout=run.subprocess.DEVNULL)
                run.run([tool],'hold',d.name)
            stamp=read(DATA/'outputs'/tool/d.name/'run.json')
            assert stamp['input_sha256']==sigs and(not stamp['ok']or stamp['qa']==sha(harness))
        grade.brief(grade.collect('hold',[tool],True))
    lab=DATA/'replay-ledger'
    lab.mkdir(exist_ok=True)
    modes=['pf058','pf065','pf066','pf068']
    versions.required=lambda q:modes
    cfg={**trial['apps'],**builds}
    source,summary,truth=versions.collect('hold',cfg,False,True)
    assert set(truth)==set(keys)and summary['n']==summary['positive']
    selected={k:metric(rows)for k,rows in source.items()}
    for name,stat in selected.items():
        if name!='pf066':stat['comparison']=paired(source['pf066'],source[name])
    old=read(prior/'tables.json')['hold']['results']
    proof={}
    for method in modes:
        if method not in tools:
            for k in ('n','exact','miss','fail','defer'):
                assert selected[method][k]==old[method][k]
        for label in keys:
            proof[label+'/'+method]=dict(score=sha(DATA/'scores'/(label+'-'+method+'.json')),run=sha(DATA/'outputs'/method/label/'run.json'))
    dump_details(lab/'results.csv',[('hold',k,rows)for k,rows in source.items()])
    write(lab/'tables.json',dict(hold=dict(info=summary,results=selected)))
    write(lab/'public-inputs.json',truth)
    write(lab/'verified.json',dict(seal=sha(pins),tables=sha(lab/'tables.json'),rows=sha(lab/'results.csv'),scores=proof,complete=True))
    print('OK',DATA.name,len(keys),{k:(v['exact'],v['miss'],v['defer'])for k,v in selected.items()},flush=True)
if __name__=='__main__':main()
