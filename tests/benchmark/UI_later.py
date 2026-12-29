"""Supplementary UI-only task. File inputs and browser downloads, no base64.
The primary timed runner is kept, even if this one runs to completion.
No reuse of reference positions. No per-item guidance. One extra table
shows the impact of taking every offered five-row batch of previews.
"""
from run import *
import desk_serial,desk_grade
def register(v):
    home=HERE
    lab=DATA.name
    assert lab in ('shelf','extension','references','hanbook','omission','lectures','repress')
    assert DATA.parent==home and DATA.parent==Path(os.environ['PF_FIRST']).resolve()
    assert v in ('83','84','88')
    method='pf0'+v
    app=home/('v0'+v+'.html');pin=read(home/('build'+v+'.json'))
    assert sha(app)==pin['app']
    dest=home/('view'+v+'-'+lab);dest.mkdir(exist_ok=True)
    images=lab=='repress'
    registered=DATA/('before.json'if images else 'registration.json')
    books=read(DATA/'ready.json')['inputs']if images else read(registered)['books']
    selected={}
    for k,value in sorted(books.items()):
        f=DATA/'pairs'/k
        assert f.resolve().parent==DATA/'pairs'and not f.is_symlink()
        mark=f/'lock.json';t=read(mark)
        if images and not t['n']:continue
        assert sha(mark)==(value['lock']if images else value)
        assert t['n'] and t['personal']is False
        assert sha(f/'truth.json')==t['goal'if images else'gold']
        assert t['input_sha256']==[sha(f/n)for n in ['old.pdf','new.pdf']]
        selected[k]=dict(lock=sha(mark),inputs=t['input_sha256'],truth=sha(f/'truth.json'),n=t['n'],split=t['split'])
    job=desk_serial.script()
    plan=dict(source=lab,app=sha(app),mode='auto'if images else'cards',parent=sha(registered),method=method,methods=[method],
          groups=sorted({v['split']for v in selected.values()}),code={p:sha(HERE/p)for p in ['UI_later.py','desk_serial.py','desk.mjs',
             'desk_grade.py','serial-desk.mjs','grade.py','ledger_full.py','scan_score.py']},pairs=selected)
    lock=dest/'before.json'
    if lock.exists():assert read(lock)==plan
    else:
        assert not list(dest.glob('outputs/*/*/run.json'))
        save(lock,plan)
    print('registered',lab,len(selected),sha(lock),flush=True)
    return dest,plan,app,job
def main(v,mode):
    dest,spec,file,job=register(v)
    if mode=='lock':return
    if mode=='run':
        env=dict(os.environ,PF_RUNTIME=sys.executable,PF_HEADROOM=str(HERE/'ramcheck.py'))
        subprocess.run(['node',job,file,DATA,dest],env=env,check=True)
    for k,x in spec['pairs'].items():
        p=dest/'outputs'/spec['method']/k;stamp=read(p/'run.json')
        assert stamp['build']==spec['app']and stamp['input_sha256']==x['inputs']
        assert all(sha(p/f)==h for f,h in stamp['out'].items())
        if stamp['ok']:
            val=read(p/'interaction.json')
            assert val['goal']==spec['mode']and len(set(val['selected']))==len(val['selected'])==val['confirmed']
            assert val['auto']+val['confirmed']<=x['n']and val['events']==[]
            assert ('raw.pdf'in stamp['out'])==(val['auto']+val['confirmed']>0)
    if spec['mode']=='auto':
        import scan_score as score
        score.DATA=dest;score.apps={};score.groups=spec['groups'];score.methods=spec['methods']
        score.seal=lambda:spec['pairs']
        score.audit(False)
    else:desk_grade.assess(dest,spec)
if __name__=='__main__':main(*sys.argv[1:])
