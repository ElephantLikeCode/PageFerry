"""Public selections, independent cohort. Reuse the registered ACL drivers."""
from world_register import *
from pathlib import Path
import acl_trial,acl_measure
from acl_trial import run,hypo_score,regular,grade
import importlib.util
assert base==run.DATA and base==acl_trial.base==acl_measure.base
def available(group,limit=''):
    assert group=='hold'
    info=read(base/'combined.json')
    assert info['plan']==sha(base/'reference.json')
    for label,v in sorted(info['books'].items()):
        if v['status']!='ok'or (limit and not re.fullmatch(limit,label)):continue
        d=base/'pairs'/label
        assert re.fullmatch('h[ei][0-2][0-9]',label) and d.resolve()==d
        assert v['lock']==sha(d/'lock.json')
        q=read(d/'lock.json')
        assert q['n']==v['n'] and q['n'] and q['kind']==v['kind']
        assert q['split']=='hold'and q['group']=='edition'and q['personal']is False
        files=[d/'old.pdf',d/'new.pdf']
        assert all(p.resolve()==p for p in files)
        assert [sha(t)for t in files]==q['input_sha256']==v['input']
        yield d,files,v['input']

def freeze():
    assert sha(base/'selection.json')=='aae12a5161c1d091e0e86a20c0a832ee9a567c75fef31912a7773aa4b042dc51'
    assert read(base/'received.json')['cohort']==sha(base/'selection.json')
    assert read(base/'combined.json')['plan']==sha(base/'reference.json')
    q=read(base/'reference.json')
    assert q['source']==sha(base/'received.json') and all(sha(here/k)==t for k,t in q['code'].items())
    homes={'pf058':'release-test.html','pf099':'test99.html','pfplate':'world-reprints/plate.html','pfguard':'world-reprints/guard.html'}
    pin(base/'plate.html',Path('qa/PageFerry-Plate.html').read_bytes())
    pin(base/'guard.html',Path('qa/PageFerry-Guard.html').read_bytes())
    methods=regular.copy()+['pfplate','pfguard']
    apps={k:sha(here/f)for k,f in homes.items()}
    assert apps['pfguard']=='5b618b7a44c789b1d8271acffc0abe9d2c8402f24ad797395299c2c92aab7915'
    assert apps['pfplate']=='a49a47da96e4f5b0c026698aee78bc9c0415539e9cdf67039d86aca994d92dae'
    assert apps['pf099']=='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'
    pin(base/'release-test.html',(here/homes['pf058']).read_bytes())
    records={d.name:sha(d/'lock.json')for d,files,inputs in available('hold')}
    assert records
    hypo_score.seal()
    code='world_trial.py world_reference.py world_register.py world_pages.py acl_trial.py acl_measure.py shuffle.py acl_stage.py acl_boundary.py grade.py run.py match.mjs second_runner.py copy_runner.py copy_grade.py gamma_local.py gamma_review.py margin_source.py proposals.mjs zotero_engine.py zotero_engine.mjs hypo_score.py hypo_adapter.js hypo_source.py hypo_trial.mjs ledger_full.py'.split()
    manifest={k:sha(here/k if k not in ('gamma_review.py','gamma_local.py','margin_source.py','shuffle.py')else Path(importlib.util.find_spec(k[:-3]).origin))for k in code}
    record=dict(books=records,scripts=manifest,apps=apps,paths=homes,methods=methods,selectors=['hypothesis','quote'],
        prep=sha(base/'combined.json'),registration=sha(base/'selection.json'),selectorsLock=sha(base/'selector/before.json'),
        cloner='1.26.7',series=2)
    reg=base/'registration.json'
    if not reg.exists():assert not list(base.glob('outputs/*/*/run.json'))
    print('roster',len(records),pin(reg,record),flush=True)
    return record

# Only change the data roster. All methods, timeouts, readback code and
# the two base geometry images are identical to those in the ACL study.
for component in [run,grade,hypo_score,acl_trial,acl_measure]:
    component.available=available
acl_trial.freeze=acl_measure.freeze=freeze
if __name__=='__main__':
    k=sys.argv[1]
    if k=='finish':acl_measure.full()
    elif k.startswith('score-'):acl_measure.assess(k[6:])
    else:acl_trial.trial(k)
