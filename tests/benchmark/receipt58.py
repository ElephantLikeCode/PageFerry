"""One-time addendum before any comparison on indices 36–83."""
from confirm import freeze,cohort
from run import DATA,Path,sha,read,save
def receipt():
    root=Path(__file__).resolve().parent
    tags=['ledger58.py','receipt58.py','amendment.md']
    files={k:sha(root/k)for k in tags}
    files.update({k:sha(DATA/k)for k in ('release-test.html','v058.html')})
    x={'original':freeze(),'indices':list(cohort),'extra':files}
    path=DATA/'confirm-addendum.json'
    if path.exists():assert read(path)==x
    else:
        assert not any(True for i in cohort for label in ('ar%02d','seam%02d')
            for p in (DATA/'outputs').glob('*/'+(label%i)+'/*'))
        save(path,x)
    return sha(path)
if __name__=='__main__':print('addendum',receipt())
