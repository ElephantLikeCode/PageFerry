"""For suites without a pf058 executable arm, validate truth consistency
against the registered arm. No change to completeness checks, reference
assignments, evaluation, rankings, uncertainty or recorded measurements.
"""
import sys
from pathlib import Path
import run
from run import DATA,HERE,sha,read
assert DATA.parent==HERE and DATA.name in ('horizon','bind40','remit')
if DATA.name=='horizon':
    import horizon_gate
    import horizon_ledger as compare
else:
    import bind_trial
    import bind_read as compare
import reference_rows,extension_rows
from grade import outputs
from ledger_full import D
assert DATA==D
s=Path(extension_rows.__file__).read_text('utf8')
edit=s.replace("base='pf058_xfdf'if g=='forms'else'pf058'","base='pf098'if D.name=='horizon'else'pf099'")
assert edit!=s and Path(reference_rows.__file__).read_text('utf8').rstrip()==edit.rstrip()
conf=read(D/'registration.json')
assert 'pf058'not in conf['tools']
compare.v=reference_rows
if __name__=='__main__':
    if not (D/'ledger/verified.json').exists():compare.inspect(False)
    proof=read(D/'ledger/verified.json')
    summary=read(D/'ledger/tables.json')['hold']
    assert proof['collector']==sha(Path(reference_rows.__file__))and proof['complete']
    labels={m for t in conf['tools']for m in outputs(t) if not (t.startswith('pf') and m.endswith('_top'))}
    assert labels==set(summary['results'])and len(conf['books'])==summary['info']['active']
    assert not summary['info']['incomplete'] and len(labels)*summary['info']['n']==proof['n']
    assert proof['rows']==sha(D/'ledger/results.csv') and proof['tables']==sha(D/'ledger/tables.json')
    assert proof['locks']==sha(D/'ledger/public-inputs.json')and proof['contrasts']==sha(D/'ledger/contrasts.json')
    print('full output',DATA.name,proof['n'],len(labels),proof['collector'])
