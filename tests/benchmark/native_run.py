"""Seal public native controls before transfer. No personal inputs."""
from native_pairs import *
from collections import Counter
def seal():
    src=Path(__file__).resolve().parent
    keys='native-plan.md native_inventory.py native_pairs.py native_score.py native_run.py run.py match.mjs moz.py by_page.js native_guided.mjs'.split()
    plan=dict(programs={k:sha(src/k)for k in keys},versions={n:sha(DATA/n)for n in ['release-test.html','test59.html','v058.html','v059.html']},
          catalogue=sha(paths('native-inputs.json')),sources=sha(paths('attachments.json')),inputs={})
    registry=read(paths('native-inputs.json'))
    assert len(registry)==38
    sources={k:m['sha']for k,m,f in eligible()}
    for split in ['nativecover','nativeshuffle']:
        counts=Counter()
        for d,fs,sigs in available(split):
            assert re.fullmatch('mzN[FD][0-9]{2}',d.name)
            r=read(d/'lock.json')
            assert sources[r['source']]==r['origin']and registry[d.name]==r and r['map']==sha(d/'lookup.json')
            assert r['input_sha256']==sigs
            plan['inputs'][d.name]=sha(d/'lock.json')
            counts.update(r['control'])
        assert sum(counts.values())==1172
        print(split,dict(counts))
    assert len(plan['inputs'])==38
    log=paths('native-before.json')
    if log.is_file():assert read(log)==plan
    else:
        assert not list((DATA/'outputs').glob('*/mzN*/run.json'))
        save(log,plan)
    print('native sealed',sha(log))
def guided():
    from moz import replay
    for d,fs,sigs in available('nativecover'):
        tag='cloner_guided';output=DATA/'outputs'/tag/d.name
        record=output/'run.json'
        if record.is_file():assert read(record)['input_sha256']==sigs;continue
        replay(tag,d,fs,sigs)
        z=read(record);z['out']={q.name:sha(q)for q in output.glob('*.pdf')}
        save(record,z)
if __name__=='__main__':
    seal()
    if '--guided'in sys.argv:guided()
