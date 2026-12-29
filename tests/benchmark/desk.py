"""Replay a production build through file inputs, never project internals.
Keep separate from all prespecified tests. Inputs must be sealed public pairs.
Set PF_FIRST to the primary lab and PF_LAB to its original panel directory.
"""
from run import *
import shutil
home=Path(os.environ.get('PF_FIRST','local/round05')).resolve()
builds={'73':'0302a162b495d9eefb9398089b6b138e1f06d34f6e2fa876133d51979227aa8b'}
def plan(version):
    filename=home/('v0'+version+'.html')
    assert sha(filename)==builds[version]
    cat=DATA.name if DATA!=home else'main'
    assert DATA==home or DATA.parent==home
    photos=cat in ('scans','press','bindery','searchable')
    assert photos or cat in ('main','fresh','final50','branches')
    root=home/('desk'+version+'-'+cat)
    root.mkdir(exist_ok=True,parents=True)
    rec=DATA/('registration.json'if cat in ('fresh','final50')else'ready.json'if photos or cat=='branches'else'all-before-68.json')
    v=read(rec)
    if photos:groups=read(DATA/'before.json')['groups']
    elif cat=='main':groups=['confirm','hold']
    elif cat=='branches':groups=['branches']
    else:groups=['hold']
    pairs={}
    for group in groups:
        for f in sorted((DATA/'pairs').glob('*/lock.json')):
            data=read(f)
            if data['split']!=group or not data['n']:continue
            d=f.parent;k=d.name
            if photos:assert re.fullmatch(r'(bi|pr|oc)[0-9]{2}-[a-z]+',k)and v['inputs'][k]['lock']==sha(f)
            elif cat=='branches':assert re.fullmatch(r'mb[a-z]+',k)and v['inputs'][data['condition']]['lock']==sha(f)
            else:
                assert re.fullmatch('ar[0-9]{2,3}',k)
                if cat=='main':assert v['inputs'][k][1]==sha(f)
                else:assert v['books'][k]==sha(f)
            assert data['personal']is False and not d.is_symlink()and d.resolve().parent==DATA/'pairs'
            assert sha(d/'truth.json')==data['goal'if photos else'gold']
            assert data['input_sha256']==[sha(d/n)for n in ('old.pdf','new.pdf')]
            pairs[k]=dict(lock=sha(f),inputs=data['input_sha256'],truth=sha(d/'truth.json'),n=data['n'],split=group)
    assert len(pairs)==dict(main=59,final50=42,fresh=16,branches=5,scans=70,press=64,bindery=55,searchable=70)[cat],(cat,len(pairs))
    name='pf0'+version
    spec=dict(method=name,app=sha(filename),groups=groups,methods=[name],mode='auto'if photos else'cards',parent=sha(rec),
       source=cat,code={p:sha(HERE/p)for p in ['desk.py','desk.mjs','scan_score.py','grade.py']},pairs=pairs)
    lock=root/'before.json'
    if lock.exists():assert read(lock)==spec
    else:
        assert not list(root.glob("outputs/*/*/run.json"));save(lock,spec)
    return root,spec,filename
def control(version,task):
    root,spec,file=plan(version)
    print(spec['source'],len(spec['pairs']),sha(root/'before.json'),flush=True)
    if task=='lock':return
    if task in ('run','probe'):
        code=['node',HERE/'desk.mjs',file,DATA,root]
        if task=='probe':code.append('--probe')
        subprocess.run(code,check=True)
        if task=='probe':return
    for k,x in spec['pairs'].items():
        p=root/'outputs'/spec['method']/k
        stamp=read(p/'run.json')
        assert stamp['build']==spec['app']and stamp['input_sha256']==x['inputs']
        assert all(sha(p/f)==h for f,h in stamp['out'].items())
        if stamp['ok']:
            v=read(p/'interaction.json')
            assert v['goal']==spec['mode']and len(set(v['selected']))==len(v['selected'])==v['confirmed']
            assert v['auto']+v['confirmed']<=x['n']and v['events']==[]
            assert ('raw.pdf'in stamp['out'])==(v['auto']+v['confirmed']>0)
    if spec['mode']=='auto':
        import scan_score as score
        score.DATA=root;score.apps={};score.groups=spec['groups'];score.methods=spec['methods']
        score.seal=lambda:spec['pairs']
        score.audit(False)
    elif task=='measure':
        import desk_grade
        desk_grade.assess(root,spec)
if __name__=='__main__':control(*sys.argv[1:])
