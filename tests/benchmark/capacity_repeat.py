"""Stage a second capacity test without modifying any first-pass output.
Use only the complete public Python manual pair. All tools stopped by
the first machine memory guard are included, plus the later release.
The scoring program runs in a separate step, outside the tool process.
"""
from run import *
import shutil
CHECKS=('zotero','margin11','maforn','pdfanno')
def setup():
    (source,pdfs,sig),=available('full')
    assert source.name=='fullLibrary' and read(source/'lock.json')['personal']is False
    dst=DATA/'capacity-retry'
    assert not dst.is_symlink() and dst.resolve().parent==DATA
    prior=read(DATA/'capacity-results.json')
    failed=sorted(t for t,v in prior.items()if v.get('problem')=='ram_guard')
    assert failed==sorted(CHECKS)
    assets={name:sha(source/name)for name in ['old.pdf','new.pdf','lock.json','truth.json','selection.json']}
    runner={p:sha(HERE/p)for p in ['capacity_repeat.py','capacity_run.py','capacity_score.py','capacity.mjs','capacity_integrity.py']}
    plan=dict(pair=assets,baseline=sha(DATA/'capacity-results.json'),cases=failed,extra={'pf065':sha(DATA/'v065.html')},tools=runner)
    folder=dst/'pairs/fullLibrary'
    if (dst/'before.json').exists():
        assert read(dst/'before.json')==plan
    else:
        assert not (dst/'outputs').exists()
        folder.mkdir(parents=True,exist_ok=True)
        for k,h in assets.items():
            child=folder/k
            assert not child.is_symlink()and child.resolve().parent==folder
            if not child.exists():shutil.copyfile(source/k,child)
            assert h==sha(child)
        save(dst/'before.json',plan)
    assert all(sha(folder/k)==v for k,v in assets.items())
    print('second trial',*failed,'pf065',sha(dst/'before.json'))
    return dst,plan,sig
def verify(dst,plan,sig):
    all_=read(dst/'capacity-results.json')
    expected=set(plan['cases'])|set(plan['extra'])
    assert expected<=all_.keys()
    rows={}
    for name in sorted(expected):
        out=dst/'outputs'/name/'fullLibrary'
        rec=out/'run.json'
        meta=read(rec)
        assert meta['input_sha256']==sig
        assert meta['tool']==name and all(sha(out/k)==v for k,v in meta['out'].items())
        assert all_[name]['ok']==meta['ok']
        if name.startswith('pf'):
            assert plan['extra'][name]==meta['build']
            if meta['ok']:assert meta['network']==0 and not meta['errors']
        for tag,v in all_.items():
            if tag not in (name,name+'_top'):continue
            assert v['eligible']==275 and v['selected']==400
            if not meta['ok']:continue
            file=dst/('capacity-'+tag+'-rows.json')
            data=read(file)
            assert len(data)==400 and len(set(i['id']for i in data))==400
            for k in ('exact','defer'):
                assert v[k]==sum(z['outcome']==k for z in data)
            assert sum(v[x]for x in ('exact','miss','defer'))==275
            assert v['exact']+v['miss']+v['unverified']==v['provided']
            assert v['provided']==sum(z['outcome']not in ('defer','unverified_no_placement') for z in data)
            rows[tag]=sha(file)
    signed=dict(plan=sha(dst/'before.json'),rows=rows,methods=sorted(all_),measures=sha(dst/'capacity-results.json'))
    if (dst/'capacity-integrity.json').is_file():signed['pages']=sha(dst/'capacity-integrity.json')
    save(dst/'verified.json',signed)
    print('verified',sorted(rows))
if __name__=='__main__':
    info=setup()
    if '--verify'in sys.argv:verify(*info)
