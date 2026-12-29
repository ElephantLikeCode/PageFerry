"""Freeze before scoring and run the same PDF and locator adapters as the
paper study. No upstream account or personal document is used."""
from pathlib import Path
import sys,re,os,importlib.util
import acl_fetch
from acl_fetch import here,read,pin,sha
base=acl_fetch.base=here/'annual'
assert base==Path(os.environ['PF_LAB']).resolve()
import acl_trial,acl_measure
from acl_trial import run,hypo_score,regular,grade
assert base==run.DATA and base==acl_trial.base==acl_measure.base
def available(group,limit=''):
    assert group=='hold'
    info=read(base/'combined.json')
    assert info['plan']==sha(base/'reference.json')
    for label,v in sorted(info['books'].items()):
        if v['status']!='ok'or (limit and not re.fullmatch(limit,label)):continue
        d=base/'pairs'/label
        assert re.fullmatch('cc[0-3][0-2]',label) and d.resolve()==d
        assert v['lock']==sha(d/'lock.json')
        q=read(d/'lock.json')
        assert q['n']==v['n'] and q['n'] and q['kind']==v['kind']
        assert q['split']=='hold'and q['group']=='edition'and q['personal']is False
        files=[d/'old.pdf',d/'new.pdf']
        assert all(p.resolve()==p for p in files)
        assert [sha(t)for t in files]==q['input_sha256']==v['input']
        yield d,files,v['input']

def freeze():
    assert read(base/'combined.json')['plan']==sha(base/'reference.json')
    assert read(base/'reference.json')['source']==sha(base/'selection.json')
    cfg=read(base/'selection.json')
    assert all(sha(here/k)==v for k,v in cfg['code'].items())
    assert all(sha(here/'volumes'/fn)==digest for group in cfg['inputs'].values() for fn,digest in group.items() if digest)
    homes={'pf058':'release-test.html','pf099':'test99.html','pfproof':'annual/proof.html','pfcounter':'Counter.html'}
    pin(base/'proof.html',Path('qa/PageFerry-Proof.html').read_bytes())
    methods=regular.copy()+['pfproof','pfcounter']
    apps={k:sha(here/f)for k,f in homes.items()}
    assert apps['pfproof']=='44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8'
    assert apps['pfcounter']=='7f406020240081abf1ab50c25bdaf64c9b362bacb3a3a605379b22f6f06bd9a4'
    assert apps['pf099']=='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'
    assert sha(Path('dist/PageFerry-Desk.html'))=='602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f'
    pin(base/'release-test.html',(here/homes['pf058']).read_bytes())
    records={d.name:sha(d/'lock.json')for d,files,inputs in available('hold')}
    assert len(records)==12
    hypo_score.seal()
    code='annual_stage.py annual_trial.py counter.js counter.mjs cfr_census.py volumes.md cfr_source.py acl_trial.py acl_measure.py shuffle.py acl_stage.py acl_boundary.py grade.py run.py match.mjs second_runner.py copy_runner.py copy_grade.py gamma_local.py gamma_review.py margin_source.py proposals.mjs zotero_engine.py zotero_engine.mjs hypo_score.py hypo_adapter.js hypo_source.py hypo_trial.mjs ledger_full.py'.split()
    manifest={k:sha(here/k if k not in ('gamma_review.py','gamma_local.py','margin_source.py','shuffle.py')else Path(importlib.util.find_spec(k[:-3]).origin))for k in code}
    record=dict(books=records,scripts=manifest,apps=apps,paths=homes,methods=methods,selectors=['hypothesis','quote'],
        prep=sha(base/'combined.json'),registration=sha(base/'selection.json'),selectorsLock=sha(base/'selector/before.json'),
        cloner='1.26.7',series=3)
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
    if k=='selector':os.environ['NODE_OPTIONS']='--experimental-strip-types'
    if k=='finish':acl_measure.full()
    elif k.startswith('score-'):acl_measure.assess(k[6:])
    else:acl_trial.trial(k)
