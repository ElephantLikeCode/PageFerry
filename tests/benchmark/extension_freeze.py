"""Register implementations for the new arXivEdits follow-up before running any.
No access to PageFerry source parameters, PDF annotations or score records.
"""
from run import *
import hypo_score as h
from cloner_modes import normalized
import shutil,importlib.util
home=Path(__file__).resolve().parent
qa={'pf058':'release-test.html','pf082':'test82.html','pf083':'test83.html'}
expected=['54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2','efab110449f35fcffb63e43bb7ae1dd2751171624b9b0b683f2248180e12d1df',
          read(DATA.parent/'build83.json')['test']]
tools=list(qa)+' gamma cloner fixed align exactmap maforn margin margin11 zotero pdfanno'.split()
selector=['hypothesis','quote']
def freeze():
    assert DATA.name=='extension'
    chosen=read(DATA/'before.json')
    assert chosen['sample']==sha(DATA/'chosen.json')
    record=read(DATA/'chosen.json')
    assert len(record['selected'])==75
    assert len(chosen['books'])+len(chosen['missing'])==75
    for name,stamp in record['code'].items():assert sha(home/name)==stamp
    books={d.name:sha(d/'lock.json')for d,_,_ in available('hold')}
    assert books=={k:v['receipt']for k,v in chosen['books'].items()if v['n']}
    code=['extension_freeze.py','extension_gate.py','extension_ledger.py','extension_rows.py','run.py','grade.py','gamma_review.py','cloner_modes.py','zotero_engine.py','zotero_engine.mjs','proposals.mjs','match.mjs','hypo_score.py','hypo_source.py','hypo_adapter.js','hypo_trial.mjs','pdfanno_text.py','ledger_full.py','extension.md']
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
    if '--modes'in sys.argv:normalized('hold')
