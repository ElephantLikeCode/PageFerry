"""Generate the replication scripts as checked, minimal substitutions to
the original GPO scripts. No other references or outcomes are inputs to
this launcher. Run once before extraction, then with 'readers' after the
registration exists. Scripts can be compared with ordinary diff."""
from pathlib import Path
import os,sys,hashlib,re
import acl_fetch
from acl_fetch import read,pin,sha,here
base=acl_fetch.base=here/'editions'
assert base==Path(os.environ['PF_LAB']).resolve()
methods=['gamma','margin','zotero','margin11','unique','cloner','align','maforn','pdfanno','pfproof','pfseries','selector']
books=['7-vol1','16-vol1','21-vol1','38-vol1','40-vol1','47-vol1']
def copy(tag,changes):
    initial=(here/('annual_'+tag+'.py')).read_text('utf8')
    target=here/('edition_'+tag+'.py')
    text=initial
    for before,after in changes:
        assert text.count(before)==1,(tag,before)
        text=text.replace(before,after)
    assert not target.is_symlink()
    if not target.exists():
        with target.open('xb')as w:w.write(text.encode())
    assert target.read_bytes()==text.encode()
    return sha(target)
lock='22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814'
common=[("here/'annual'","here/'editions'")]
def readers():
    signature=sha(base/'registration.json')
    raw=read(base/'registration.json')
    assert raw['registration']==sha(base/'selection.json')and raw['methods']+['selector']==methods
    both=common+[(lock,signature)]
    print('decoder',copy('decode',both))
    print('ref',copy('ref',both))
    print('results',copy('recheck',[('from annual_ref import *','from edition_ref import *')]))
def before():
    assert not (base/'prepared').exists()or (base/'entry.json').is_file()
    assert sha(here/'editions.md')=='f19dce99f13529d7df606597283b843d745dc10ae78ea2064ba8bc38257ab917'
    files={p:sha(Path(p))for p in ['dist/PageFerry-Desk.html','qa/PageFerry-Proof.html','qa/PageFerry-Series.html',
               'dist/PageFerry-Series.html','tools/series.mjs','web/series.js']}
    signature=files['qa/PageFerry-Series.html']
    sg=common+[("PF_LAB=local/round05/annual","PF_LAB=local/round05/editions"),
        ("books=['36-vol1','14-vol2','37-vol1','49-vol1']","books="+repr(books)),
        ("'annual_stage.py','volumes.md'","'edition_stage.py','annual_stage.py','edition_plan.py','edition_trial.py','edition_source.py','editions.md','volumes.md'"),
        ("name=f'cc{i}{j}'","name=f'ec{i}{j}'"),
        ("record=dict(inputs=src,window=width","record=dict(entry=sha(base/'entry.json'),inputs=src,window=width")]
    check="""entry=read(base/'entry.json')
    assert cfg['entry']==sha(base/'entry.json')
    assert all(sha(Path(k))==v for k,v in entry['files'].items())
    homes={'pf058':'release-test.html','pfproof':'editions/proof.html','pfseries':'editions/series.html'}
    pin(base/'series.html',Path('qa/PageFerry-Series.html').read_bytes())"""
    tr=common+[("cc[0-3][0-2]","ec[0-5][0-2]"),
        ("homes={'pf058':'release-test.html','pf099':'test99.html','pfproof':'annual/proof.html','pfcounter':'Counter.html'}",check),
        ("methods=regular.copy()+['pfproof','pfcounter']","methods=[t for t in regular if t!='pf099']+['pfproof','pfseries']\n    assert methods+['selector']==entry['methods']"),
        ("assert apps['pfcounter']=='7f406020240081abf1ab50c25bdaf64c9b362bacb3a3a605379b22f6f06bd9a4'","assert apps['pfseries']=='"+signature+"'"),
        ("    assert apps['pf099']=='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'\n",""),
        ('assert len(records)==12','assert 0<len(records)<=18'),
        ('annual_stage.py annual_trial.py counter.js counter.mjs','edition_plan.py edition_stage.py edition_trial.py editions.md edition_source.py annual_stage.py annual_trial.py'),
        ("series=3","series=4")]
    info=dict(books=books,files=files,methods=methods,code={k:sha(here/k)for k in
              ('edition_plan.py','editions.md','edition_source.py','volumes.md','annual_stage.py','annual_trial.py','acl_trial.py','acl_measure.py')},
              stage=copy('stage',sg),trial=copy('trial',tr))
    print('independent plan',pin(base/'entry.json',info))
if __name__=='__main__':
    if sys.argv[1:]==['readers']:readers()
    elif not sys.argv[1:]:before()
    else:raise ValueError('unknown mode')
