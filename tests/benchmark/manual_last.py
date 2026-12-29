from run import *
import gc
base=DATA/'manual-check'
frozen=base/'extra-before.json'
def seal():
    keys=['manual-study.md','manual_extra.py','grade.py','pybuild.py','pdfanno_text.py','run.py','zotero_engine.py','cross_eval.py','manual_last.py','ledger_full.py']
    keys2=['v058.html','release-test.html','test59.html','v059.html','manual-check/manual-lock.json']
    table={k:sha(Path(__file__).parent/k)for k in keys}
    table.update({k:sha(DATA/k)for k in keys2})
    assert table['test59.html']=='628489ff573350185482bcdfa0987ffd2a7dc1b6a70af998fcce4fa52191871e'
    if not frozen.exists():
        assert not list((DATA/'outputs').glob('*/gc*/*'))
        save(frozen,table)
    else:assert read(frozen)==table
    print('locked',sha(frozen))
if __name__=='__main__':seal()
