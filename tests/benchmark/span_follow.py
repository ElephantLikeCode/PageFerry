"""Generate a focused follow-up using exactly the original public GPO
sampling and output scoring scripts. App, data and script locks precede
all extraction. Preserve both earlier experiments in other directories.
"""
import os,re,collections,json,sys
from pathlib import Path
import acl_fetch
from acl_fetch import here,read,pin,sha
base=acl_fetch.base=here/'follow'
assert base==Path(os.environ['PF_LAB']).resolve()
books=['17-vol1','19-vol1','23-vol1','26-vol1','33-vol1','43-vol1']
methods=['gamma','zotero','margin11','pfproof','pfseries','pfpages','selector']
def generate(tag,edits):
    inp=here/('annual_'+tag+'.py')
    out=here/('follow_'+tag+'.py')
    body=inp.read_text('utf8')
    for before,after in edits:
        assert body.count(before)==1,(tag,before)
        body=body.replace(before,after)
    assert out.resolve()==out and not out.is_symlink()
    raw=body.encode('utf8')
    if not out.exists():
        with out.open('xb')as fh:fh.write(raw)
    assert out.read_bytes()==raw
    return sha(out)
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
def decisions():
    covers=read(base/'combined.json')
    rows={k:read(base/'clashes'/(k+'.json'))for k in covers['books']}
    for k,w in rows.items():
        assert w['original']==w['kept']+len(w['removed'])
        assert w['kept']==covers['books'][k].get('n',0)
        assert sorted({i for mode in w['lost'].values() for v in mode for i in v})==w['removed']
    return pin(base/'decisions.json',dict(panels=sha(base/'combined.json'),rows=rows))
common=[("here/'annual'","here/'follow'")]
def lock():
    entry=base/'entry.json'
    assert entry.exists()or not (base/'prepared').exists()
    files={k:sha(Path(k))for k in ['dist/PageFerry-Desk.html','dist/PageFerry-Annual.html','dist/PageFerry-Pages.html',
       'qa/PageFerry-Proof.html','qa/PageFerry-Series.html','qa/PageFerry-Pages.html','web/carryover.js','tools/pages.mjs','bridge/carryover/carryover.mbt']}
    inputs={}
    for vol in books:
        group=inputs[vol]={}
        for year in (2024,2025):
            for ext in ('pdf','xml'):
                fn=f'CFR-{year}-title{vol}.{ext}'
                file=here/'volumes'/fn
                group[fn]=sha(file) if file.is_file() else None
    filters=common+[("PF_LAB=local/round05/annual","PF_LAB=local/round05/follow"),
        ("books=['36-vol1','14-vol2','37-vol1','49-vol1']","books="+repr(books)),
        ("'annual_stage.py','volumes.md'","'follow_stage.py','follow_trial.py','span_follow.py','continuation.md','continuation_source.py','annual_stage.py','annual_trial.py','volumes.md'"),
        ("name=f'cc{i}{j}'","name=f'fc{i}{j}'"),
        ("record=dict(inputs=src,window=width","record=dict(entry=sha(base/'entry.json'),inputs=src,window=width"),
        ("    freeze=pin(file,record)","    assert src==read(base/'entry.json')['inputs']\n    freeze=pin(file,record)"),
        ("    summary=dict(label=tag,","    import span_follow\n    marked=span_follow.distinct(marked,counts,tag,None)\n    summary=dict(label=tag,")]
    body="""entry=read(base/'entry.json')
    assert cfg['entry']==sha(base/'entry.json') and cfg['inputs']==entry['inputs']
    assert all(sha(Path(k))==v for k,v in entry['files'].items())
    assert all(sha(here/k)==v for k,v in entry['code'].items())
    import span_follow
    decision=span_follow.decisions()
    homes={'pf058':'release-test.html','pfproof':'follow/proof.html','pfpages':'follow/pages.html','pfseries':'follow/series.html'}
    pin(base/'pages.html',Path('qa/PageFerry-Pages.html').read_bytes())
    pin(base/'series.html',Path('qa/PageFerry-Series.html').read_bytes())"""
    trial=common+[("cc[0-3][0-2]","fc[0-5][0-2]"),
        ("homes={'pf058':'release-test.html','pf099':'test99.html','pfproof':'annual/proof.html','pfcounter':'Counter.html'}",body),
        ("methods=regular.copy()+['pfproof','pfcounter']","methods=span_follow.methods[:-1]\n    assert methods+['selector']==entry['methods']"),
        ("assert apps['pfcounter']=='7f406020240081abf1ab50c25bdaf64c9b362bacb3a3a605379b22f6f06bd9a4'","assert apps['pfseries']==entry['files']['qa/PageFerry-Series.html']"),
        ("assert apps['pf099']=='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'","assert apps['pfpages']==entry['files']['qa/PageFerry-Pages.html']"),
        ("assert len(records)==12","assert 0<len(records)<=18"),
        ("annual_stage.py annual_trial.py counter.js counter.mjs","span_follow.py follow_stage.py follow_trial.py continuation.md continuation_source.py annual_stage.py annual_trial.py"),
        ("series=3","resolution=decision,series=5")]
    st=generate('stage',filters)
    tr=generate('trial',trial)
    code={k:sha(here/k)for k in ('continuation.md','continuation_source.py','span_follow.py','annual_stage.py','annual_trial.py',
          'acl_trial.py','acl_measure.py','volumes.md','follow_stage.py','follow_trial.py','span_controls.py')}
    print('study plan',pin(entry,dict(books=books,methods=methods,files=files,code=code,inputs=inputs,stage=st,trial=tr)),flush=True)
def readers():
    z=read(base/'registration.json')
    assert z['resolution']==decisions()and z['methods']+['selector']==methods
    fixed=common+[("22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814",sha(base/'registration.json'))]
    for kind in ['decode','ref']:print(kind,generate(kind,fixed))
    print('recheck',generate('recheck',[('from annual_ref import *','from follow_ref import *')]))
if __name__=='__main__':{'lock':lock,'readers':readers}[sys.argv[1]]()
