"""Repeat the same fixture trials with actual Desk downloads. All original
labels and published attempts stand. Never write in the original fixture tree."""
from print_score import checksummed,base,stage,load,root,pin,command,extract,official,source,score
from pathlib import Path
import gc

home=base/'desk-renewed'
def audit():
    assert root.name=='print-holdout'
    plan=load(home/'plan.json');reg=checksummed(home/'plan.json')
    assert checksummed(root/'inputs.json')==plan['signature']
    assert checksummed(base/'desk_renewed.mjs')==plan['reader']
    entry=load(root/'inputs.json')['arms']
    assert set(entry)==set(plan['sheets'])
    command(sorted(home.glob('*.pdf')))
    records={}
    for k,v in entry.items():
        pdf,reader,dups=source(k,v)
        assert v['inputs']==plan['sheets'][k]
        for flag in plan['flags']:
            key=k+'-1376-'+('on'if flag else'off')
            stamp=load(home/(key+'.json'))
            assert [stamp[t]for t in ['plan','id','width','flag','state','storage','total']]==[reg,k,1376,flag,False,0,v['n']]
            path=home/(key+'.pdf')
            assert stamp['digest']==checksummed(path)
            after=Path(str(path)+'.z.json')
            plain=score(pdf,extract(path),'pdf',dups)
            imported=score(reader,official(after),'z',dups)
            records[key]=dict(proof=stamp,pdf=plain,worker=imported,readHash=checksummed(after))
            print(key,'checkbox',stamp['enabled'],[(u['counts']['at'],u['counts']['complete'],u['counts']['extra'],u['counts']['n'])for u in [plain,imported]],flush=True)
            gc.collect()
    print('desk fixtures',pin(home/'summary.json',dict(plan=reg,sources={p:checksummed(base/p)for p in ['print_score.py','zotero_io.mjs','desk_renewed.py']},records=records)))
if __name__=='__main__':audit()
