"""Separate exploratory panels for the new versioned-URL selection.
The input list and the 27 settings are fixed. Keep all unscored rows.
Do not use these observations to amend the numerical reference.
"""
from world_prospective import available,base,read,sha,pin,here
import world_panels as panels
from world_panels import v
from collections import defaultdict,Counter
from pathlib import Path
import sys
assert base==v.base and base.name=='world-follow'
v.available=available
def judge(cfg,flags):
    token,shared,order,rows=cfg
    presented=read(v.home/'screens.json')
    assert presented['plan']==token and len(flags)==len(order),(len(flags),len(order))
    tally={k:v.view[z]for k,z in zip(order,flags)}
    for k,z in tally.items():assert presented['entries'][k]['image']or z=='unclear'
    scores=dict(explicit=defaultdict(Counter))
    for a in rows:
        assert a['arm']=='explicit' and a['id'].startswith('hr')
        status=tally[a['id']+'/'+a['prediction']]if a['prediction']else ('none'if a['result']=='defer'else'absent')
        scores['explicit'][a['method']][status]+=1
    for who,c in sorted(scores['explicit'].items()):
        assert sum(c.values())==len(shared)
        if who in ('pfletters','pfguard','gamma','gamma_plain','hypothesis','zotero'):print(who,dict(c))
    print('sealed',pin(v.home/'decisions.json',dict(plan=token,screens=sha(v.home/'screens.json'),flags=tally,scores=scores)))
if __name__=='__main__':
    cfg=v.study()
    print('pinned',cfg[0],len(cfg[1]),len(cfg[2]),flush=True)
    if sys.argv[1]=='stage':
        v.gather(*cfg)
        dual=[]
        for f in sorted((v.home/'coords').glob('*.json')):
            for k,loc in read(f)['regions'].items():
                if loc and loc[1]==[[1000000,0]]:dual.append(k)
        pin(v.home/'cross.json',dict(plan=cfg[0],adapter=sha(Path(__file__)),unavailable=dual))
        v.render(*cfg)
    elif sys.argv[1]=='judge':judge(cfg,''.join(sys.argv[2:]))
