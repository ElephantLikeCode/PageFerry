"""Register implementations for the new arXivEdits follow-up before running any.
No access to PageFerry source parameters, PDF annotations or score records.
"""
from run import *
import hypo_score as h
from cloner_modes import normalized
import shutil,importlib.util
home=Path(__file__).resolve().parent
qa={'pf058':'release-test.html','pf066':'test66.html','pf065':'test65.html'}
expected=['54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2','512f4e841bd57ee7974f518f04498713be8dcafa33014f971e3a0cc743beb098','f97890f11163583f8fb83a80ed098100c7bbe1f6ac5c58d4444f8737c48a80d7']
tools=list(qa)+' gamma cloner fixed align exactmap maforn margin margin11 zotero pdfanno'.split()
selector=['hypothesis','quote']
def freeze():
    assert DATA.name=='final50'
    chosen=read(DATA/'before.json')
    books={d.name:sha(d/'lock.json')for d,_,_ in available('hold')}
    assert books=={k:v['receipt']for k,v in chosen['books'].items()if v['n']}
    code=['final50_freeze.py','final50_gate.py','final50_ledger.py','gamma_limit.py','variants_last.py','run.py','grade.py','gamma_review.py','cloner_modes.py','zotero_engine.py','zotero_engine.mjs','proposals.mjs','match.mjs','hypo_score.py','hypo_source.py','hypo_adapter.js','hypo_trial.mjs','pdfanno_text.py','ledger_full.py','final50.md']
    signatures={k:sha(Path(importlib.util.find_spec('gamma_review').origin)if k=='gamma_review.py'else home/k)for k in code}
    apps={}
    for k,t in zip(qa.values(),expected):
        dst=DATA/k
        if not dst.is_file():shutil.copyfile(DATA.parent/k,dst)
        assert sha(dst)==t
        apps[k]=t
    h.groups=['hold'];h.seal()
    info=dict(registered=sha(DATA/'before.json'),books=books,code=signatures,apps=apps,bindings=qa,
        tools=tools,gammaLimits=[100,60],selection=selector,selectorSeal=sha(DATA/'selector/before.json'),metric='same source/target + glyph range as locked references; denominator includes failures',paired=6000)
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
    if '--modes'in sys.argv:normalized('hold')
