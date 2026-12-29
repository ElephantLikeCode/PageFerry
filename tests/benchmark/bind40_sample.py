"""One fixed sample of the 40 unseen records from the upstream training split. No backfill or rankings.
Only public PDFs and alignment metadata. Never redistribute PDFs or comments.
Pass --fetch separately to access the single allowlisted public host.
"""
from run import *
import fetch, gold, shutil
from fetch import source, table, order, pdfpath, sample
H=Path(__file__).parent
assert DATA.name=='round05' or (DATA/'arXivEdits').exists()
prior=sample
sample=prior.with_name('train.json')
def table():
    data=read(sample)
    earlier=read(prior)
    assert len(earlier)==150
    earlier.update(read(prior.with_name('dev.json')))
    assert len(earlier)==225
    assert not (set(data)&set(earlier))
    assert not ({source(data,k)for k in data}&{source(earlier,k)for k in earlier})
    return data
indices=range(333,373)
folder=DATA/'bind40'
def info():
    seq=sorted(table(),key=order)
    assert len(seq)==526 and len(set(seq))==526
    return {i:seq[i-225]for i in indices}
def checked(f,x):
    if f.exists():assert read(f)==x,f.name
    else:save(f,x)
def prep():
    assert sample.is_file()
    d=table(); cohort=info()
    folder.mkdir(exist_ok=True)
    assert len(set(source(d,k)for k in d))==526
    codes={k:sha(H/k)for k in ['bind40.md','bind40_sample.py','fetch.py','gold.py','grade.py','match.mjs','run.py']}
    prev=read(DATA/'horizon/chosen.json')['selected']
    older=read(DATA/'field48/chosen.json')['selected']
    assert list(sorted(int(x)for x in prev))==list(range(273,333))
    selection={str(i):source(d,k)for i,k in cohort.items()}
    assert not (set(selection.values()) & (set(prev.values())|set(older.values())))
    p=folder/'chosen.json'
    if not p.exists():assert not list((folder/'outputs').glob('*/*/run.json'))
    checked(p,dict(alignments=sha(sample),code=codes,selected=selection))
    print('fixed sample',sha(p),len(cohort),flush=True)
    return cohort,d
def download(host):
    cohort,d=prep()
    assert host in ['export.arxiv.org']
    # The existing fetcher enforces size/host limits, spacing and a stop
    # on throttle, persistent access failures, or a forbidden response.
    assert not (folder/'before.json').exists()
    import time
    for v in [DATA,*(DATA/k for k in ('fresh','final50','extension','field48','horizon'))]:
        rows=v/'papers'/'downloads.ndjson'
        if rows.exists():
            for entry in rows.read_text().splitlines():
                row=json.loads(entry)
                if row.get('error')in (403,429)and time.time()-row['time']<3600:raise SystemExit('wait after rate signal')
    fetch.raw=folder/'papers'
    fetch.table=lambda:{k:d[k]for k in cohort.values()}
    fetch.fetch(len(cohort),host)
def build():
    cohort,d=prep()
    fetch.raw=folder/'papers'
    base={h for root in (DATA,DATA/'fresh',DATA/'final50',DATA/'extension',DATA/'field48',DATA/'horizon') for p in (root/'pairs').glob('*/lock.json')for h in read(p).get('original',[])if isinstance(h,str)}
    s=folder/'pairs';s.mkdir(exist_ok=True);gold.pairs=s
    index={};missing=[]
    for i,k in cohort.items():
        expected=[pdfpath(k,t)for t in ('1','2')]
        if not all(f.exists()for f in expected):missing.append(i);continue
        hashes=[sha(f)for f in expected]
        assert not base.intersection(hashes)
        if not (s/('ar%02d'%i)/'lock.json').exists():
            subprocess.run([sys.executable,H/'ramcheck.py','3201','19900'],check=True,stdout=subprocess.DEVNULL)
        gold.stage(k,i,d[k])
        src=s/('ar%02d'%i)
        lock=read(src/'lock.json')
        assert lock['original']==hashes and lock['personal']==False and lock['idx']==i
        assert lock['gold']==sha(src/'truth.json')
        if lock['n']:assert lock['input_sha256']==[sha(src/t)for t in ['old.pdf','new.pdf']]
        index[src.name]=dict(order=i,article=source(d,k),n=lock['n'],receipt=sha(src/'lock.json'),raw=hashes)
    checked(folder/'before.json',dict(sample=sha(folder/'chosen.json'),missing=missing,books=index))
    print(len(index),len(missing),sum(v['n']for v in index.values()),sha(folder/'before.json'))
if __name__=='__main__':
    if '--fetch'in sys.argv:download(sys.argv[-1])
    elif '--build'in sys.argv:build()
    else:prep()
