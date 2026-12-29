"""Stratify review annotations without reading any tool output."""
from gold import *
from discussion import paths
from run import available
here=Path(__file__).resolve().parent
def chosen():
    docs={}
    for d,files,sigs in available('reviews'):
        lock=read(d/'lock.json')
        assert lock['gold']==sha(d/'truth.json')
        old=read(d/'truth.json')
        ids=[k for k,v in old.items()if v['kind']=='unknown']
        rank=sorted(ids,key=lambda k:order('reader-open-12/'+d.name+'/'+k))
        docs[d.name]=dict(selected=rank[:12],total=len(ids),lock=sha(d/'lock.json'))
    assert sum(v['total']for v in docs.values())==549
    return docs
def lock():
    ledger=paths('reader-sample.json')
    obj=dict(source=sha(paths('reader-before.json')),code=sha(here/'reader_sample.py'),
             plan=sha(here/'adjudication.md'),items=chosen())
    if ledger.exists():assert read(ledger)==obj
    else:dump(ledger,obj)
    return obj['items']
def sample(docs):
    i=0
    for name,doc in docs.items():
        d=pairs/name
        refs=read(d/'truth.json')
        for key in doc['selected']:
            i+=1
            yield i,d,key,refs[key]
if __name__=='__main__':
    docs=lock()
    all_=list(sample(docs))
    summary=Counter((r['stratum'])for i,d,k,r in all_)
    sizes=Counter('1-3'if len(r['before'])<=3 else '4-12'if len(r['before'])<=12 else '13-37' if len(r['before'])<=37 else '38+'for i,d,k,r in all_)
    print(len(docs),len(all_),summary,sizes,sha(paths('reader-sample.json')))
    print({k:(len(t["selected"]),t["total"])for k,t in docs.items()})
