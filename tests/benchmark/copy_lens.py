"""Sensitivity to metadata. No output is edited. Never interpret an unmatched
output as proof of an incorrect location if the owner cannot be verified."""
from copy_count import *
from copy_grade import vis,union_match
from functools import lru_cache
from authentic import fmt
def paths(scope,key,method):
    return base/('after'+method[-2:])/scope/'pass1'/key if method.startswith('pf')and int(method[-2:])>=89 else base/scope/'outputs'/method/key
def ranking(truth,output):
    old=truth.before
    visible=vis(output,[a for a in scan(output)if a['page']<len(truth.target)])if output else{}
    observed=scan(output)if output else[]
    # The whole matching is redone for each criterion. Reuse only the
    # original physical and quote-based truth, never infer links from
    # nearest centre or best output. Preserve type and reply structure.
    def change(items,mode):
        for source in items:
            row=source.copy()
            if mode!='all':
                row['author']=''
                if mode=='geometry':row['msg']=''
                elif mode=='breaks':row['msg']=fmt(row['msg'],'lf')
            yield row
    z={}
    for criterion in ['all','without','breaks','geometry']:
        selected=union_match(list(change(old,criterion)),list(change(observed,criterion)),truth.body,truth.letters,visible)
        z[criterion]=group(selected)
    z['read']=group(observed)
    z['duplicate']=group(v for v in observed if v['page']in truth.duplicates)
    for key in truth.stat['known']:
        levels=[z[t].get(key,0)for t in ['all','without','breaks','geometry']]+[min(truth.stat['known'][key],z['read'].get(key,0))]
        assert levels==sorted(levels)
    return z
def record(path,j,k,method,truth):
    log=check(path,j,method)
    p=path/'raw.pdf'
    data=None
    if p.is_file():
        try:data=fitz.open(p)
        except (RuntimeError,ValueError):pass
    value=ranking(truth,data)
    if data:data.close()
    return dict(result=value,run=signature(path/'run.json'),pdf=log['files'].get('raw.pdf'),status=log['status'])
def main(version,action):
    assert version.isdecimal()and int(version)>=89 and action in ['prepare','all','update']
    scope_map={s:ready(s)for s in ['native','edition']}
    name='pf0'+version
    plan=base/('lens'+version)
    sources={label:signature(base/label/'registered.json')for label in scope_map}
    sources[name]=signature(base/('after'+version)/'pinned.json')
    code={n:signature(here/n)for n in ['copy_lens.py','copy_lens.txt','copy_count.py','copy_runner.py','copy_grade.py','direct_original.py','authentic.py']}
    jobs={s:{k:j['tools']+[name]for k,j in work.items()}for s,work in scope_map.items()}
    marker=plan/'registered.json'
    save(marker,dict(sources=sources,code=code,jobs=jobs))
    print('registered',name,signature(marker),flush=True)
    if action=='prepare':return
    trials={};done=True
    for scope,cases in jobs.items():
        trials[scope]={}
        for key,tags in cases.items():
            j=scope_map[scope][key]
            out=plan/scope/key
            missing=[]
            for method in tags:
                path=paths(scope,key,method)
                if not(path/'run.json').exists():
                    if action=='all':raise ValueError('waiting '+key+' '+method)
                    done=False;continue
                if not(out/(method+'.json')).is_file():missing.append(method)
            if missing:
                subprocess.run([sys.executable,here/'ramcheck.py','3180','36000'],check=True,stdout=subprocess.DEVNULL)
                a,b=pair(j)
                with fitz.open(a)as left,fitz.open(b)as right:
                    truth=identity(j,left,right)
                    save(out/'truth.json',truth.stat)
                    for method in missing:
                        item=record(paths(scope,key,method),j,key,method,truth)
                        save(out/(method+'.json'),item)
                        if method in ['gamma','pf088',name,'align']:
                            print(key,method,*[sum(v.values())for v in item['result'].values()],flush=True)
                        fitz.TOOLS.store_shrink(90);gc.collect()
            if not(out/'truth.json').is_file():continue
            rows={}
            for method in tags:
                p=out/(method+'.json')
                if not p.is_file():continue
                rows[method]=read(p)
                assert rows[method]['run']==signature(paths(scope,key,method)/'run.json')
            trials[scope][key]=dict(labels=rows,truth=read(out/'truth.json'),inspect=j['inspect'],mode=j['mode'],n=j['n'])
    panel=dict(lock=signature(marker),trials=trials)
    if done:
        save(plan/'scores.json',panel)
        print('sealed',name,signature(plan/'scores.json'))
    else:
        tmp=plan/'open.json'
        assert not tmp.is_symlink()
        tmp.write_text(json.dumps(panel,separators=(',',':')),encoding='utf8')
        print('partial',name)
if __name__=='__main__':main(*sys.argv[1:])
