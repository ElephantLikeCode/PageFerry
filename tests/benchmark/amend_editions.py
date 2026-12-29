"""Pre-score amendment for the GPO replications. The planned duplicate
check stopped in the first extraction on ec31. Keep the failed originals.
Repeat the same sampling, dropping EVERY member of coincident old OR new
ranges, without re-filling. Never edit paths in the first extraction.
Use PF_LAB=local/round05/checked. Prepare, run checked_stage.py, seal,
register via checked_trial.py and then generate the three readers.
"""
import os,sys,hashlib,json,re,collections
from pathlib import Path
import acl_fetch
from acl_fetch import pin,read,sha,here
base=acl_fetch.base=here/'checked'
assert base==Path(os.environ['PF_LAB']).resolve()
prior=here/'editions'
entry=read(prior/'entry.json')
assert sha(prior/'entry.json')=='742686347a4b6fdcc3dcff3f6c7694f7e3e86b13d7cad0c60c7b30b199a51a3d'
assert sha(here/'edition_stage.py')==entry['stage']and sha(here/'edition_trial.py')==entry['trial']
assert not(prior/'registration.json').exists() and not list(prior.glob('outputs/*/*/run.json'))
def basic(out,template,edits):
    before=(here/(template+'.py')).read_text('utf8')
    for x,y in edits:
        assert before.count(x)==1,(template,x)
        before=before.replace(x,y)
    p=here/('checked_'+out+'.py')
    if not p.exists():
        with p.open('xb')as w:w.write(before.encode())
    assert p.resolve()==p and p.read_bytes()==before.encode()
    return sha(p)
def distinct(marked,counts,tag,evidence):
    # Test physical ranges rather than selector strings. Identical
    # selections at different page offsets remain different marks.
    def pos(m,kind):
        key,span=('source','before')if kind=='old'else('page','after')
        if m[key]is None:return None
        return m[key],tuple(m[span][0]),tuple(m[span][-1])
    block=set();lost={};stats=collections.Counter()
    for mode in ['old','new']:
        table=collections.defaultdict(list)
        for i,(m,_)in enumerate(marked):
            z=pos(m,mode)
            if z is not None:table[z].append(i)
        colliding=[v for v in table.values()if len(v)>1]
        for same in colliding:
            block.update(same)
            stats[mode+'Groups']+=1
            stats[mode+'Members']+=len(same)
        lost[mode]=[[i+1 for i in same]for same in colliding]
    for i in sorted(block):
        arm=marked[i][0]['stratum']
        counts[arm]-=1
        if counts[arm]==0:del counts[arm]
    kept=[slot for j,slot in enumerate(marked)if j not in block]
    sig=sha(json.dumps([m for m,_ in marked],separators=(',',':'),ensure_ascii=True,sort_keys=True).encode())
    pin(base/'clashes'/(tag+'.json'),dict(original=len(marked),rows=sig,kept=len(kept),lost=lost,stats=dict(stats),
        removed=sorted(i+1 for i in block),attempt=evidence))
    return kept
def prepare():
    assert (base/'amend.json').is_file()or not list(base.glob('outputs/*/*/run.json'))
    pin(base/'entry.json',(prior/'entry.json').read_bytes())
    pin(base/'initial.json',(prior/'selection.json').read_bytes())
    first={}
    for folder in (prior/'pairs').iterdir():
        if not folder.is_dir():continue
        assert re.fullmatch('ec[0-5][0-2]',folder.name)
        first[folder.name]={k:sha(folder/f)for k,f in [('old','old.pdf'),('new','new.pdf'),('truth','truth.json'),('lock','lock.json')]if (folder/f).exists()}
    assert 'ec31'in first and set(first['ec31'])=={'old','new'}
    assert not (prior/'prepared/ec31.json').exists()
    code="""    import amend_editions
    before=marked
    # Save the unmodified PDF digest only where an earlier attempt exists.
    # Reopen a second copy, leaving the marked document untouched.
    trial=None
    if (amend_editions.prior/'pairs'/tag/'old.pdf').is_file():
        with fitz.open(stream=old,filetype='pdf')as original:
            trial=[sha(annotate(original,marked)),sha(new)]
    marked=amend_editions.distinct(before,counts,tag,trial)
    """
    place=("here/'editions'","here/'checked'")
    stage=basic('stage','edition_stage',[place,
       ("    summary=dict(label=tag,",code+"summary=dict(label=tag,"),
       ("record=dict(entry=sha(base/'entry.json'),","record=dict(amend=sha(base/'amend.json'),entry=sha(base/'entry.json'),")])
    trial=basic('trial','edition_trial',[place,("'editions/proof.html'","'checked/proof.html'"),("'editions/series.html'","'checked/series.html'"),
       ("record=dict(books=records,","record=dict(resolution=sha(base/'decisions.json'),books=records,"),
       ("code='edition_plan.py","code='checked_stage.py checked_trial.py amend_editions.py edition_plan.py"),
       ("    methods=[t for t in regular","    import amend_editions\n    amend_editions.seal()\n    methods=[t for t in regular")])
    decision=dict(initial=sha(base/'initial.json'),code=sha(Path(__file__)),first=first,stage=stage,trial=trial,
      trigger='ec31',prior=sha(base/'entry.json'),rule='drop-all-same-source-or-destination-no-refill')
    print('amendment',pin(base/'amend.json',decision),flush=True)
def seal():
    plan=read(base/'amend.json')
    assert plan['code']==sha(Path(__file__))and plan['stage']==sha(here/'checked_stage.py')and plan['trial']==sha(here/'checked_trial.py')
    msg=read(base/'selection.json')
    assert msg.pop('amend')==sha(base/'amend.json')and msg==read(base/'initial.json')
    sets=read(base/'combined.json')['books'];summary={}
    for k,z in sets.items():
        v=summary[k]=read(base/'clashes'/(k+'.json'))
        assert v['kept']==z.get('n',0)
        assert v['original']==v['kept']+len(v['removed'])
        assert sorted(set(i for maps in v['lost'].values()for group in maps for i in group))==v['removed']
        old=plan['first'].get(k)
        if old:
            assert v['attempt']==[old['old'],old['new']]
            if not v['removed']:assert v['attempt']==z['input']
        if k==plan['trigger']:assert v['lost']['old']
    value=pin(base/'decisions.json',dict(operation=sha(base/'amend.json'),panels=sha(base/'combined.json'),rows=summary))
    print('untouched sample except clashes',sum(v['original']for v in summary.values()),
          {k:v['stats']for k,v in summary.items()if v['removed']},value,flush=True)
def readers():
    seal()
    study=sha(base/'registration.json')
    focus=[("here/'annual'","here/'checked'"),
       ("22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814",study)]
    print('decoder',basic('decode','annual_decode',focus))
    print('ref',basic('ref','annual_ref',focus))
    print('results',basic('recheck','annual_recheck',[('from annual_ref import *','from checked_ref import *')]))
if __name__=='__main__':{'prepare':prepare,'seal':seal,'readers':readers}[sys.argv[1]]()
