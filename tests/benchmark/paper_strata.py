"""Counts by origin. Only public arXivEdits groups and anonymized scores."""
from pathlib import Path
from collections import Counter,defaultdict
import json,sys
directory=Path(__file__).parent
def rd(f):return json.loads(f.read_bytes())
def summarize(group,tool):
    root=directory/'fresh'if group=='new'else directory
    expected='hold'if group=='new'else group
    totals=defaultdict(Counter)
    flags=defaultdict(Counter)
    missing=0
    for p in sorted((root/'pairs').glob('ar??/lock.json')):
        t=rd(p)
        if t['split']!=expected or not t['n']:continue
        f=root/'scores'/(p.parent.name+'-'+tool+'.json')
        if not f.exists():missing+=1;continue
        assert t['personal']is False
        r=rd(f)
        for a in r['rows']:
            if a['method']not in (tool,tool+'_all',tool+'_plain'):continue
            assert a['positive']
            z=totals[a['method'],a['kind']];z['n']+=1
            if a['result']=='exact':z['exact']+=1
            elif a['result']=='defer':z['review']+=1
            elif a['result']=='failed':z['fail']+=1
            else:z['wrong']+=1
        if tool.startswith('pf'):
            raw=root/'outputs'/tool/p.parent.name/'positions.json'
            if not raw.exists():continue
            for a in rd(raw):
                if a['status']!='same':flags[a['status']][a.get('reason','?')]+=1
    if missing:return
    for m in dict.fromkeys(k[0]for k in totals):
        line=' '.join(k+'='+str(z['exact'])+'/'+str(z['n'])+(' !'+str(z['wrong'])if z['wrong']else'')+(' f'+str(z['fail'])if z['fail']else'')for (name,k),z in sorted(totals.items())if name==m)
        print(group,m,line,flush=True)
    if flags and '--flags'in sys.argv:print({k:dict(v)for k,v in flags.items()})
for g in ['confirm','new','dev']:
    for t in (['pf058','pf063','pf065','gamma','zotero','margin']if '--rivals'in sys.argv else['pf058','pf065']):summarize(g,t)
