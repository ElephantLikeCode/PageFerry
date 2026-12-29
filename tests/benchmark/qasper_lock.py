"""Seal all retrieved QASPER papers before looking at outputs."""
from gold import *
from run import available
def main():
    locks=sorted(pairs.glob('qa*/lock.json'))
    if len(locks)!=24:raise SystemExit("incomplete, check receipts before proceeding "+str(len(locks)))
    obj=dict(inputs={p.parent.name:sha(p)for p in locks},scripts={k:sha(DATA/k)for k in ['qasper-plan.md','qasper-extra.md','qasper_build.py','qasper_get.py']},
        matchers={k:sha(DATA/k)for k in ['final-test.html','short-frozen.html','manual-test.html','match.mjs']})
    f=DATA/'qasper-lock.json'
    if f.is_file():assert obj==read(f)
    else:dump(f,obj)
    for group in ('qarevised','qacontrol'):
        rows=[read(p)for p in locks if read(p)['split']==group]
        print(group,len(rows),len(list(available(group))),sum(r['n']for r in rows),sum(r['available']for r in rows),sum(r['identity']for r in rows))
    print('ids',len(locks),sha(f))
if __name__=='__main__':main()
