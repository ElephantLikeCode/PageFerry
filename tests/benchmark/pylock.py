"""Seal supplemental source, inputs, score definitions and allowed frozen builds."""
from run import *
sets=['python','pyneg']
proof={}
for p in sorted([*(DATA/'pairs').glob('cp*/lock.json'),*(DATA/'pairs').glob('py*/lock.json')]):
    lock=read(p)
    assert lock['split']in sets+['pycontrol'] and lock['personal']==False
    assert lock['gold']==sha(p.parent/'truth.json')
    proof[p.parent.name]=sha(p)
assert len(proof)==56
files=['python-plan.md','python_docs.py','pybuild.py','python/2.json','python/9.json','pylock.py',
    'grade.py','run.py','match.mjs','zotero_engine.mjs','zotero_engine.py','proposals.mjs','manual-test.html','proof-test.html']
lock=dict(pairs=proof,files={f:sha(DATA/f)for f in files},groups=sets)
receipt=DATA/'py-lock.json'
if receipt.is_file():assert read(receipt)==lock
else:save(receipt,lock)
print('lock',sha(receipt))
for split in sets:print(split,len([d for d,*_ in available(split)]))
