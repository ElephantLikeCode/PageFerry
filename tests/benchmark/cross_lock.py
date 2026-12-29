from run import *
paths=['cross-plan.md','crosspaper.py','cross_eval.py','inset-test.html','manual-test.html']
pairs={p.parent.name:sha(p)for p in sorted((DATA/'pairs').glob('seam*/lock.json'))}
assert len(pairs)==36
lock=dict(pairs=pairs,resources={k:sha(DATA/k)for k in paths})
file=DATA/'seam-lock.json'
if file.exists():assert lock==read(file)
else:save(file,lock)
print(sha(file))
