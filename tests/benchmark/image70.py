"""Repeat the fixed image study with an additional build.
The inputs and previous ledgers are read-only. Record a separate replay.
"""
import run
from run import DATA,sha,read,save,available,HERE
import scan_engine as runner, scan_score as scorer,press_stage
from pathlib import Path
import sys
def start(ver,tests,release):
    assert DATA.name in ('scans','press')and ver in ('69','70','71','72')
    target=DATA.parent/('image'+ver+'-'+DATA.name)
    target.mkdir(exist_ok=True)
    assert not target.is_symlink()and target.resolve().parent==DATA.parent
    tool='pf0'+ver
    apps={tool:['test'+ver+'.html',tests]}
    assert sha(DATA.parent/apps[tool][0])==tests and sha(DATA.parent/('v0'+ver+'.html'))==release
    series=runner.groups if DATA.name=='scans'else press_stage.groups
    def seal():
        assert sha(DATA/'ready.json')==read(DATA/'before.json')['ready']
        pin=read(DATA/'ready.json')['inputs']
        assert len(pin)==(70 if DATA.name=='scans'else 64)
        seen=set()
        for g in series:
            for d,p,sigs in available(g):
                name=d.name
                assert name not in seen
                assert pin[name]['inputs']==sigs and pin[name]['split']==g
                assert pin[name]['lock']==sha(d/'lock.json')and pin[name]['truth']==sha(d/'truth.json')
                seen.add(name)
        assert seen==set(pin)
        source={k:sha(HERE/k)for k in ('run.py','match.mjs','scan_score.py','scan_engine.py','press_stage.py','scan_stage.py')}
        stamp=dict(lab=DATA.name,trial=sha(DATA/'before.json'),ready=sha(DATA/'ready.json'),apps=apps,standalone=release,
                   groups=series,methods=[tool],evaluated_after_trial=True,runner=sha(Path(__file__)),adapter=source)
        lock=target/'before.json'
        if lock.exists():assert read(lock)==stamp
        else:
            assert not list(target.glob('outputs/*/*/run.json'))
            save(lock,stamp)
        print('replay',DATA.name,tool,len(pin),sha(lock),flush=True)
        return pin
    # available() still resolves the original registered inputs.
    # New output paths resolve only into the separate empty directory.
    assert run.DATA==DATA
    runner.DATA=scorer.DATA=target
    runner.apps=scorer.apps=apps
    runner.methods=scorer.methods=[tool]
    runner.groups=scorer.groups=series
    scorer.seal=seal
    q=seal()
    if len(sys.argv)>1 and sys.argv[1]=='lock':return
    if len(sys.argv)>1 and sys.argv[1]!='score':raise ValueError('invalid argument')
    if len(sys.argv)==1:runner.compare(tool,q)
    scorer.audit(False)
if __name__=='__main__':start('70','aed53717e66f2d8f756c11919cd3185eb4df330594acac100290c06f39afc3fa','229442cf0dd29c92c5727e7bd7c65e722b4d310cafff9453cbc9d707d6ea0ebc')
