"""Measure the explicit naming decision, including failures and distractors."""
from run import *
import desk_grade as grade
from ledger_full import metric
assert DATA.name=='branches'
def evaluate(ver):
    assert ver.isdigit()and len(ver)==2
    base=DATA.parent
    app=base/('v0'+ver+'.html')
    assert sha(app)==read(base/('build'+ver+'.json'))['app']
    parent=read(DATA/'plan.json')
    folder=base/('names'+ver)
    folder.mkdir(exist_ok=True)
    label='pf0'+ver
    pairs={}
    for d,files,h in available('branches'):
        entry=read(d/'lock.json')
        cond=entry['condition']
        assert parent['pairs'][d.name]==cond
        reg=read(DATA/'ready.json')['inputs'][cond]
        assert entry['gold']==reg['truth']==sha(d/'truth.json')
        assert reg['lock']==sha(d/'lock.json')and h==reg['inputs']
        pairs[d.name]=dict(inputs=h,n=entry['n'],lock=reg['lock'],truth=reg['truth'])
    assert len(pairs)==5
    note=dict(app=sha(app),method=label,pairs=pairs,mode='names',parent=sha(DATA/'plan.json'),code={t:sha(HERE/t)for t in ['names_ui.py','names_ui.mjs','desk_grade.py','grade.py','ledger_full.py']})
    before=folder/'before.json'
    if before.is_file():assert read(before)==note
    else:
        assert not list(folder.glob('outputs/*/*/run.json'))
        save(before,note)
    subprocess.run(['node',HERE/'names_ui.mjs',app,DATA,folder],check=True)
    receipts={};tables={};sets=[]
    for k,x in pairs.items():
        g=parent['pairs'][k];path=folder/'outputs'/label/k
        stamp=read(path/'run.json')
        assert stamp['build']==note['app']and stamp['input_sha256']==x['inputs']
        assert all(sha(path/name)==h for name,h in stamp['out'].items())
        ok=stamp['ok']
        name=label+'_names'
        data=grade.read_rows(DATA/'pairs'/k,path,x,{label:'automatic.pdf',name:'raw.pdf'},ok)
        extra=dict(ok=ok,receipt=sha(path/'run.json'))
        if ok:
            rec=read(path/'interaction.json')
            assert not rec['events']and rec['goal']==note['mode']
            assert all(u['id']==v['id']and (not u['placed']or u['pred']==v['pred'])and u['n']<=1 and v['n']<=1 for u,v in zip(data[label],data[name]))
            assert rec['auto']==sum(x['n']for x in data[label])
            assert rec['auto']+rec['confirmed']==sum(x['n']for x in data[name])
            assert rec['actions']*2<=rec['confirmed']
            extra.update(rec)
        receipts[g]=extra
        tables[g]={n:metric(v)for n,v in data.items()}
        for key,rows in data.items():sets.append((g,key,rows))
        print(g,*[tables[g][n]['exact']for n in (label,name)],extra.get('actions'),tables[g][name]['miss'],tables[g][name].get('unsafe'),flush=True)
    grade.finish(folder/'ledger',before,tables,sets,receipts,dict(application=note['app']))
if __name__=='__main__':evaluate(sys.argv[1])
