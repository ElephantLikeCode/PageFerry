"""Register implementations for the new arXivEdits follow-up before running any.
No access to PageFerry source parameters, PDF annotations or score records.
"""
from run import *
import hypo_score as h
from cloner_modes import normalized
import shutil,importlib.util
home=Path(__file__).resolve().parent
qa={'pf058':'release-test.html','pf093':'test93.html','pf094':'test94.html'}
expected=['54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2',read(DATA.parent/'build93.json')['test'],
          read(DATA.parent/'build94.json')['test']]
tools=list(qa)+' gamma cloner fixed align exactmap maforn margin margin11 zotero pdfanno'.split()
selector=['hypothesis','quote']
def freeze():
    assert DATA.name=='field48'
    chosen=read(DATA/'before.json')
    assert chosen['sample']==sha(DATA/'chosen.json')
    record=read(DATA/'chosen.json')
    assert chosen['sample']=='9092123f76c0df34b4a6cc85e230b8e76851242135faa2b624846be8f7f71f87'
    assert len(record['selected'])==48
    assert len(chosen['books'])+len(chosen['missing'])==48
    for name,stamp in record['code'].items():assert sha(home/name)==stamp
    books={d.name:sha(d/'lock.json')for d,_,_ in available('hold')}
    assert books=={k:v['receipt']for k,v in chosen['books'].items()if v['n']}
    code=['field48_freeze.py','field48_gate.py','field48_ledger.py','extension_rows.py','run.py','grade.py','gamma_review.py','cloner_modes.py','zotero_engine.py','zotero_engine.mjs','proposals.mjs','match.mjs','hypo_score.py','hypo_source.py','hypo_adapter.js','hypo_trial.mjs','pdfanno_text.py','ledger_full.py','field48.md']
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
