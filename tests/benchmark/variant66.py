"""Lock and check the full public text and native comparison of the new variant.
Classified as an exploratory replay; previous results have already been seen.
This runner never transfers document data to any network service.
"""
from run import *
from ledger_full import splits
import gc
groups=(['reviews','reviewneg','cleanfront','cleandup'] if DATA.name=='reserve'else splits+['manuals','manualneg','reviews','reviewneg','cleanfront','cleandup'])
v='66'
tool='pf0'+v
test=DATA/('test'+v+'.html')
source=Path(__file__).resolve().parent
def prepare():
    assert sha(test)=='512f4e841bd57ee7974f518f04498713be8dcafa33014f971e3a0cc743beb098'
    app=DATA/('v0'+v+'.html')
    assert sha(app)=='7eed619f57546db8705acb44d7ad620648719c25efd5aea8f038968682c82e61'
    pins=dict(app=sha(app),test=sha(test),runner=sha(Path(__file__)),code={k:sha(source/k) for k in ['run.py','grade.py','match.mjs']},inputs={})
    for g in groups:
        for d,files,sigs in available(g):
            meta=read(d/'lock.json')
            assert meta['personal'] is False
            gold=('lookup.json','map') if g in ('cleanfront','cleandup')else('truth.json','gold')
            assert meta[gold[1]]==sha(d/gold[0])
            pins['inputs'][d.name]=[g,sha(d/'lock.json'),meta[gold[1]],*sigs,meta['n']]
    f=DATA/('all-before-'+v+'.json')
    if f.exists():assert read(f)==pins
    else:
        assert not(DATA/'outputs'/tool).exists()
        save(f,pins)
    print(tool,len(groups),len(pins['inputs']),sha(f),flush=True)
def one(group):
    assert group in groups
    pins=read(DATA/('all-before-'+v+'.json'))
    assert pins['test']==sha(test)and pins['runner']==sha(Path(__file__))
    os.environ['PF_TEST']=str(test)
    for d,files,sigs in available(group):
        name=d.name;seal=pins['inputs'][name]
        assert group==seal[0]and sigs==seal[3:5] and seal[1]==sha(d/'lock.json')
        if not(DATA/'outputs'/tool/name/'run.json').exists():
            subprocess.run([sys.executable,source/'ramcheck.py','3030','6500'],check=True,stdout=subprocess.DEVNULL)
        run([tool],group,re.escape(name))
        receipt=read(DATA/'outputs'/tool/name/'run.json')
        assert receipt['input_sha256']==sigs and (not receipt['ok']or receipt.get('qa')==pins['test'])
    if group=='forms':
        outputs=list((DATA/'outputs'/tool).glob('form*/*.xfdf'))
        assert outputs
        cp=os.pathsep.join([str(source),str(source/'pdfbox/pdfbox-app-3.0.8.jar')])
        subprocess.run(['java','-cp',cp,'ReadXFDF',*outputs],check=True,stdout=subprocess.DEVNULL)
    if group not in ('cleanfront','cleandup'):
        subprocess.run([sys.executable,source/'grade.py',group,tool,'--force'],check=True)
if __name__=='__main__':
    if len(sys.argv)<2:prepare()
    else:one(sys.argv[1])
