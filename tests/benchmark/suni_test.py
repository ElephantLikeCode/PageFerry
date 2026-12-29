"""Apply paired-anchor recipes only in the explicit, manual-map comparison."""
from drawing_stage import *
from suni_pair import invoke,inspect
from collections import Counter
import sys
apply_script="""set -eu
cat >/tmp/recipe.json
/app/sunipdf-cli revision-transfer apply /doc/old.pdf /doc/new.pdf --recipe /tmp/recipe.json --out /tmp/copied.pdf >&2
cat /tmp/copied.pdf"""
def transfer(source,lookup,out,debug=False):
    links=lookup['dest']
    pairs=[(i,v[0])for i,v in enumerate(links)if v is not None]
    rc,log=inspect(source,pairs)
    assert rc in (0,2)and log['operation']=='inspect'
    assert log['old_sha256']==sig(source/'old.pdf')and log['new_sha256']==sig(source/'new.pdf')
    assert log['page_index_base']==1 and log['annotation_index_base']==0
    assert len(log['pages'])==len(pairs)
    recipe=dict(version=1,old_sha256=log['old_sha256'],new_sha256=log['new_sha256'],pairs=[],acknowledge_repeated_transfer=False)
    count=Counter(mapped=len(pairs),examined=0,selected=0,declined=0,anchors=0)
    errors=Counter()
    def P(c,d):return [round(c,4),round(d,4)]
    for page in log['pages']:
        i=page['old_page']-1;j=page['new_page']-1
        assert (i,j)in pairs
        s,x,y,r=links[i][1]
        c=page['candidates'];count.update(examined=len(c))
        a=[]
        for obj in c:
            if obj['refusal']or not obj.get('fingerprint'):
                count.update(declined=1)
                errors[obj.get('refusal')or'unavailable']+=1
            else:a.append({k:obj[k]for k in ['index','fingerprint']})
        if not a:continue
        align=dict(mode='identity')
        if s!=1 or x or y or r:
            points=[[50.,70.],[180.,170.]]
            next_points=[P(x-s*v,y+s*u)if r else P(x+s*u,y+s*v)for u,v in points]
            align=dict(mode='anchors',old_points=points,new_points=next_points)
            count.update(anchors=1)
        count.update(selected=len(a))
        recipe['pairs'].append(dict(old_page=i+1,new_page=j+1,old_sheet_id=None,new_sheet_id=None,
            confirmed=True,selections=a,alignment=align))
    count.update(pairs=len(recipe['pairs']))
    fix(out/'audit.json',dict(counters=dict(count),code=rc,complete=log['complete']))
    if debug:print(count,errors.most_common(2))
    if not recipe['pairs']:return
    raw=json.dumps(recipe,separators=(',',':')).encode()
    task=invoke(source,['/bin/sh','-ec',apply_script],raw)
    if debug:print(task.returncode,task.stderr[:400])
    status=[task.returncode,len(task.stdout)]
    fix(out/'exit.json',status)
    if not task.stdout.startswith(b'%PDF-'):raise RuntimeError('refusal')
    report=json.loads(task.stderr)
    assert report['operation']=='apply'
    assert report['output_sha256']==hashlib.sha256(task.stdout).hexdigest()
    fix(out/'raw.pdf',task.stdout)
if __name__=='__main__':
    for i in sys.argv[1:]:
        assert i in modes
        folder=base/'books'/'set01'
        pilot=base/'probe'/i
        assert (folder/'native.pdf').exists()
        fix(pilot/'in/old.pdf',(folder/'native.pdf').read_bytes())
        fix(pilot/'in/new.pdf',(folder/(i+'.pdf')).read_bytes())
        transfer(pilot/'in',read(folder/(i+'.json')),pilot/'out',True)
