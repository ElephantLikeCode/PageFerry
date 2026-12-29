"""Re-evaluate the pre-existing technical example independently of the old ledgers."""
import tech_pair as ex,tech_score as score,run as engines
import os,sys,json,shutil,subprocess
from pathlib import Path
from run import sha,read,HERE
src=ex.DATA
assert src==HERE/'technical'
plan=ex.stage()
assert plan==read(src/'before.json')
previous=read(src/'ledger/verified.json')
assert previous['source']==sha(HERE/'tech_score.py')and previous['plan']==sha(src/'before.json')
dest=src.parent/'external_case'
dest.mkdir(exist_ok=True)
assert not dest.is_symlink()
def copy(f,r):
    assert not f.is_symlink()and not r.is_symlink()and r.resolve().is_relative_to(dest)
    assert f.is_file()and f.stat().st_size<32*1024*1024
    r.parent.mkdir(exist_ok=True,parents=True)
    if not r.is_file():shutil.copyfile(f,r)
    assert sha(r)==sha(f)
print('original',sha(src/'test.zip'),plan['marks'],flush=True)
if (dest/'attachment.zip').exists():assert sha(dest/'attachment.zip')==ex.archive
else:copy(src/'test.zip',dest/'attachment.zip')
for f in ('old.pdf','new.pdf','lock.json'):
    q=Path('pairs')/ex.name/f;copy(src/q,dest/q)
copy(src/'before.json',dest/'before.json')
for t in ex.tools:
    q=Path('outputs')/t/ex.name
    receipt=src/q/'run.json'
    assert sha(receipt)==previous['cases'][t]['receipt']
    for f in ['run.json',*read(receipt)['out']]:
        assert Path(f).name==f
        copy(src/q/f,dest/q/f)
versions={'pf099':HERE/'test99.html','pfprobe':HERE/'paragraphD/qa/test.html'}
identity=read(HERE/'paragraphD/experiment.json')
engines.DATA=score.DATA=dest
for k,t in versions.items():
    assert sha(t)==identity['base'if k=='pf099'else'staged']['qa']
    os.environ['PF_TEST']=str(t)
    receipt=dest/'outputs'/k/ex.name/'run.json'
    if not receipt.exists():
        subprocess.run([sys.executable,HERE/'ramcheck.py','3700','14500'],stdout=subprocess.DEVNULL,check=True)
        engines.run([k],'technical')
    assert read(receipt)['qa']==sha(t)
score.measure(False,list(versions))
actual=read(dest/'replay/tables.json')
assert all(previous==actual[k]for k,previous in read(src/'ledger/tables.json').items())
for k in [*versions,'gamma','gamma_all','cloner','zotero']:print(k,actual[k])
print('matched existing ledger, identical inputs',sha(dest/'replay/tables.json'))
