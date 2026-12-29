"""Register implementations for the new arXivEdits follow-up before running any.
No access to PageFerry source parameters, PDF annotations or score records.
"""
from run import *
import hypo_score as h
import shutil,importlib.util
home=Path(__file__).resolve().parent
qa={'pf058':'release-test.html','pf097':'test97.html','pf098':'test98.html'}
expected=['54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2',read(DATA.parent/'build97.json')['test'],
          read(DATA.parent/'build98.json')['test']]
tools=['pf097','pf098']+' gamma margin margin11 zotero'.split()
selector=['hypothesis','quote']
def freeze():
    assert DATA.name=='horizon'
    chosen=read(DATA/'before.json')
    assert chosen['sample']==sha(DATA/'chosen.json')
    record=read(DATA/'chosen.json')
    assert chosen['sample']=='9a0a9b4d8b91725f62037a5dae30081302e3a527a136eda5f05d555f940ae4ce'
    assert len(record['selected'])==60
    assert len(chosen['books'])+len(chosen['missing'])==60
    for name,stamp in record['code'].items():assert sha(home/name)==stamp
    books={d.name:sha(d/'lock.json')for d,_,_ in available('hold')}
    assert books=={k:v['receipt']for k,v in chosen['books'].items()if v['n']}
    code=['horizon_freeze.py','horizon_gate.py','horizon_ledger.py','extension_rows.py','run.py','grade.py','gamma_review.py','zotero_engine.py','zotero_engine.mjs','proposals.mjs','match.mjs','hypo_score.py','hypo_source.py','hypo_adapter.js','hypo_trial.mjs','ledger_full.py','horizon.md']
    signatures={k:sha(Path(importlib.util.find_spec('gamma_review').origin)if k=='gamma_review.py'else home/k)for k in code}
    apps={}
    for k,t in zip(qa.values(),expected):
        dst=DATA/k
        if not dst.is_file():shutil.copyfile(DATA.parent/k,dst)
        assert sha(dst)==t
        apps[k]=t
    h.groups=['hold'];h.seal()
    info=dict(registered=sha(DATA/'before.json'),books=books,code=signatures,apps=apps,bindings=qa,
        tools=tools,selection=selector,selectorSeal=sha(DATA/'selector/before.json'),metric='same source/target + glyph range as locked references; denominator includes failures',paired=6000)
    f=DATA/'registration.json'
    if f.exists():assert read(f)==info
    else:
        assert not list((DATA/'outputs').glob('*/*/run.json'))
        assert not list((DATA/'selector').glob('ar*.json'))
        save(f,info)
    print(len(books),sum(v['n']for v in chosen['books'].values()),len(tools),sha(f),flush=True)
if __name__=='__main__':
    freeze()
    if '--selector'in sys.argv:h.grade(False)

