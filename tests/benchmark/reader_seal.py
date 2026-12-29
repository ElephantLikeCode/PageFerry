"""Freeze the supplementary reader run and check its published source manifest."""
from run import *
from discussion import paths,allowed
from collections import defaultdict
def seal():
    src=Path(__file__).resolve().parent
    keys='discussion-links.json open-review.md reader-plan.md discussion.py attachments.py publications.py reader_marks.py reader_seal.py reader_ledger.py gold.py pybuild.py run.py grade.py pdfanno_text.py match.mjs proposals.mjs ledger_extra.py ledger_full.py zotero_engine.mjs zotero_engine.py'.split()
    cases=read(paths('measures.json'))
    sources=read(paths('attachments.json'))
    books=read(paths('index.json'))
    papers=read(paths('finals.json'))
    assert len(books)==22 and len(sources)==31 and len(cases)==18
    assert all(q.get('sha')and not q.get('duplicate')for q in sources.values())
    assert all(allowed(q['url'])for q in sources.values())
    table={p:sha(src/p)for p in keys}
    app={p:sha(DATA/p)for p in ['release-test.html','test59.html','v058.html','v059.html']}
    ext={p:sha(paths(p))for p in ['index.json','attachments.json','finals.json','measures.json']}
    for n in ['reviews','reviewneg']:
        loaded={d.name:sha(d/'lock.json')for d,files,sig in available(n)}
        assert loaded
        assert loaded=={k:code for c in cases.values()for k,code in c['records'].items()if k.startswith('rv'if n=='reviews'else'rn')}
        assert all(read(DATA/'pairs'/k/'lock.json')['gold']==sha(DATA/'pairs'/k/'truth.json')for k in loaded)
    ledger=paths('reader-before.json')
    summary=dict(app=app,code=table,data=ext)
    if ledger.is_file():assert read(ledger)==summary
    else:
        for sub in ('rv','rn'):
            assert not list((DATA/'outputs').glob('*/'+sub+'[0-9][0-9]/run.json'))
        save(ledger,summary)
    print('reader lock',sha(ledger),flush=True)
    for n in ['reviews','reviewneg']:
        active=Counter();flow=Counter();d=0
        for folder,f,s in available(n):
            ix=read(folder/'lock.json');active.update(ix['strata']);flow.update(ix['flow']);d+=1
        print(n,d,sum(active.values()),dict(active),dict(flow),flush=True)
if __name__=='__main__':seal()
