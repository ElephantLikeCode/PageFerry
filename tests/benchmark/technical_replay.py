"""Recheck inserted page counters on the development example. Separate log."""
from tech_pair import *
import tech_score
version=sys.argv[1];assert version.isdigit() and len(version)==2
build=read(DATA.parent/('build'+version+'.json'))
label='pf0'+version
candidate=DATA.parent/('test'+version+'.html')
assert sha(candidate)==build['test']
assert sha(DATA.parent/('v0'+version+'.html'))==build['app']
os.environ['PF_TEST']=str(candidate)
before=stage()
run([label],'technical')
out=read(DATA/'outputs'/label/name/'run.json')
assert out['qa']==build['test'] and out['ok']
if (DATA/'ledger/verified.json').is_file():
    tech_score.measure(False,[label])
    assert all(read(DATA/'replay/tables.json')[k]==v for k,v in read(DATA/'ledger/tables.json').items())
else:print('awaiting full score')
