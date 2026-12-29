"""Run the pre-registered public scan panels with the same external OCR."""
from run import *
import scan_engine as runner,scan_score as scorer,scan_default as defaults
assert DATA.name=='searchable'and DATA.parent==runner.directory.parent
methods=['fixed','align','cloner','maforn','pf070','gamma']
apps={'pf070':['test70.html','aed53717e66f2d8f756c11919cd3185eb4df330594acac100290c06f39afc3fa']}
groups=runner.groups
def seal():
    loc=DATA/'preprocess.json'
    cfg=read(loc);ready=read(DATA/'ready.json')
    assert ready['source']==sha(loc)
    assert cfg['terms']==sha(HERE/'searchable-plan.md')and cfg['engine']==sha(HERE/'ocr_layer.py')
    assert cfg['adapter']==sha(HERE/'searchable.py')and cfg['source']==sha(HERE/'ocr_models.py')
    origin=DATA.parent/'scans'
    assert cfg['reference']==sha(origin/'before.json')and cfg['ready']==sha(origin/'ready.json')
    library=read(origin/'ready.json')['inputs']
    for name,value in apps.values():assert value==sha(DATA.parent/name)
    items={}
    for group in groups:
        for d,files,sigs in available(group):
            info=ready['inputs'][d.name]
            assert sigs==info['inputs']and info['split']==group
            assert info['truth']==library[d.name]['truth']==sha(d/'truth.json')
            assert info['lock']==sha(d/'lock.json')and read(d/'lock.json')['prior']==library[d.name]['lock']
            for j,k in enumerate(library[d.name]['inputs']):
                record=ready['documents'][k]
                assert record['original']==k and record['output']==info['inputs'][j]
            items[d.name]=info
    assert items==ready['inputs']and len(items)==70
    code={k:sha(HERE/k)for k in ('searchable_run.py','scan_default.py','scan_engine.py','scan_score.py',
          'run.py','match.mjs','cloner_modes.py','scan_overlap.py')}
    code.update(gamma=sha(Path(runner.gamma_local.__file__)),client=sha(Path(runner.gamma_review.__file__)))
    stamp=dict(ready=sha(DATA/'ready.json'),methods=methods,groups=groups,apps=apps,code=code,lab=DATA.name)
    frozen=DATA/'before.json'
    # The original scoring pipeline and all runners retain their hashes.
    # The separate area-only overlap report now intersects in double
    # precision. It is never imported or used by any primary scorer.
    prior=read(frozen)
    old='979473a142f398c9a2dca37265f4b3b3aaf63be66ef5a91d8c50065590ce6475'
    new='0532bf4743ea71e2d53961f9c7ab2291975a3e09b9aee8e464c1e8f395aa5dfe'
    assert prior['code']['scan_overlap.py']==old and stamp['code']['scan_overlap.py']==new
    assert dict(prior,code={**prior['code'],'scan_overlap.py':new})==stamp
    appendix=DATA/'area-update.json'
    update=dict(original=sha(frozen),method=sha(Path(__file__)),old=old,new=new,
                rationale='Secondary IoU only. Compute intersections in double precision.')
    if appendix.exists():assert read(appendix)==update
    else:save(appendix,update)
    print(DATA.name,len(items),sha(frozen),flush=True)
    return items
if __name__=='__main__':
    runner.methods=scorer.methods=methods
    runner.apps=scorer.apps=apps
    scorer.seal=seal
    pin=seal()
    for target in sys.argv[1:]:
        if target=='prepare':continue
        if target=='score':scorer.audit(False)
        elif target=='partial':scorer.audit(True)
        elif target=='gamma':defaults.run_scan(pin)
        elif target in methods:runner.compare(target,pin)
        else:raise RuntimeError('unregistered method')
