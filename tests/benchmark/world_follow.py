"""A prospective confirmation on remaining explicitly versioned articles."""
import world_register as w
from world_register import sha,pin,here,read,sys,os,counts
from pathlib import Path
original=w.base
base=here/'world-follow'
def create():
    # The only previous input here is the public selection catalogue.
    saved=w.base
    try:
        w.base=w.shared.base=original
        seed,keys,prior=old_catalogue()
    finally:w.base=w.shared.base=saved
    assert seed=='aae12a5161c1d091e0e86a20c0a832ee9a567c75fef31912a7773aa4b042dc51'
    used={v['paper']for v in prior.values()}
    for split in ['train','dev','test']:
        used.update(t['arxiv_link'].split('/abs/')[-1]for t in read(here/f'arXivEdits/data/sentence_alignment/{split}.json').values())
    work={}
    for p,v in sorted(keys,key=lambda k:(-counts(keys[k]),sha(('recheck-'+k[0]+'/'+str(k[1])).encode()))):
        if not v or p in used or counts(keys[p,v])<2:continue
        used.add(p)
        work['hr%02d'%len(work)]=dict(paper=p,v=v,n=len(keys[p,v]),distinct=counts(keys[p,v]))
    assert 0<len(work)<=37
    first=read(original/'selection.json')
    info={key:first[key]for key in ['parts','total','accessed','groups','papers','editions','exclusion']}
    info.update(previous=seed,jobs=work,protocol=sha(here/'world-follow.md'),source=sha(Path(__file__)),layers={g:sha(here/g) for g in ['world_register.py','world_reference.py','acl_stage.py','gold.py','acl_fetch.py','acl_trial.py','acl_measure.py','run.py','grade.py','match.mjs','hypo_trial.mjs']},references=sha(here/'world_prospective.py'),
      apps={d+'/'+k:sha(Path(d)/('PageFerry-'+k+'.html'))for d in ['qa','dist']for k in ['Guard','Letters']})
    return pin(base/'selection.json',info),keys,work
old_catalogue=w.catalogue
w.base=w.shared.base=base
w.catalogue=create
if __name__=='__main__':
    if sys.argv[1]=='select':
        fp,_,work=create();print('remaining',len(work),sum(r['n']for r in work.values()),fp)
    elif sys.argv[1]=='articles':
        assert sha(base/'selection.json')==sys.argv[2] and '--fetch'in sys.argv
        w.stage_docs()
