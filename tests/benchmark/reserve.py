"""Use a dedicated PF_LAB, never a sibling private folder."""
from pathlib import Path
import json,hashlib,os,sys,shutil
base=Path(__file__).resolve().parent
d=Path(os.environ["PF_LAB"]).resolve()
pre=Path(os.environ["PF_FIRST"]).resolve()
assert d!=pre and d.name=='reserve'
d.mkdir(exist_ok=True,parents=True)
def digest(b):return hashlib.sha256(b).hexdigest()
def load(f):return json.loads(f.read_text(encoding='utf8'))
def save_checked(dest,value):
    if dest.exists():assert dest.read_bytes()==value
    else:dest.write_bytes(value)
def prep():
    batch=load(base/'reserve-links.json')
    assert len(set(batch))==len(batch)==22 and not set(batch)&set(load(base/'discussion-links.json'))
    src=(base/'discussion.py').read_text(encoding='utf8')
    assert src.count('(?:tc|acp)d?')==1
    src=src.replace('(?:tc|acp)d?', '(?:amt|hess|essd|se|cp|bg)d?')
    save_checked(d/'discussion.py',src.encode('utf8'))
    save_checked(d/'discussion-links.json',(base/'reserve-links.json').read_bytes())
    for n in ('attachments.py','publications.py','reader_marks.py','reader-plan.md'):
        save_checked(d/n,(base/n).read_bytes())
    work=d/'open-review'
    work.mkdir(exist_ok=True)
    index={p:digest((d/p).read_bytes())for p in ['discussion.py','discussion-links.json','attachments.py','publications.py','reader_marks.py','reader-plan.md']}
    index.update(plan=digest((base/'reserve-plan.md').read_bytes()))
    save_checked(work/'prospective.json',json.dumps(index,separators=(',',':'),sort_keys=True).encode('ascii'))
    print('sources',len(batch),digest((work/'prospective.json').read_bytes()))
def inspect():
    work=d/'open-review'
    for k in ('attachments','finals'):
        f=work/(k+'.json')
        a,b=map(load,[pre/'open-review'/f.name,f])
        overlap={z['sha']for z in a.values()if 'sha'in z}&{z['sha']for z in b.values()if 'sha'in z}
        assert not overlap,(k,len(overlap))
        print(k,len(b),len([x for x in b.values()if x.get('sha')]),'overlap',len(overlap))
    print('index',len(load(work/'index.json')))
if __name__=='__main__':
    prep()
    if '--inspect'in sys.argv:inspect()
