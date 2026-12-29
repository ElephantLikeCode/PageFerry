"""Second diagnostic on clean pages, with separate place, attribution,
failure and abstention counts. Never rerun any tool."""
from surface_alt import *
base=here/'clean-pages'
def lock():
    manifest=dict(older=plan(),scripts={key:signature(here/key)for key in ['clean_pages.py','clean-pages.md','surface_alt.py','second_stage.py','second_grade.py','copy_grade.py']},
        original={tag:[signature(here/tag/s)for s in ['public.json','retry/results.json']]for tag in cohorts})
    path=base/'study.json'
    stage.lib=base
    stage.pin(path,manifest)
    return signature(path)
def test(tag,version,entry):
    reg=lock()
    home=grade.lib=runner.lib=stage.lib=here/tag
    src=home/('public.json'if version=='first'else'mount-follow/comparison.json')
    prev=read(src)['rows'][entry]
    runs={name:(home if version=='first'else home/'mount-follow',row)for name,row in prev['results'].items()}
    if version=='first':
        for k,v in read(home/'retry/results.json')['trials'].items():
            if k.split('/')[0]!=entry:continue
            for name,row in v['results'].items():
                assert prev['results'][name]['status']=='failed'
                runs['recheck-'+name]=(home/'retry',row)
    key,kind=entry.split('-');assert kind=='inset'
    book=grade.targets()[key][kind]
    files=runner.path(key,kind)
    assert prev['inputs']==book['inputs']==[signature(p)for p in files]
    memo={};results={}
    with fitz.open(files[0])as old,fitz.open(files[1])as dst:
        truth=grade.prepare(old,dst,book,kind)
        original=scan(old)
        p0={};p1={};skipped=[]
        with grade.stripped(old)as clean:
            for num in sorted({x['page']for x in original}):
                valid=stage.check_fit(clean[num],dst[num])
                assert (valid<0)==(num in book['orderChanged'])
                if valid<0:skipped.append(num);continue
                p0[num]=charpoints(clean[num]);p1[num]=charpoints(dst[num])
                assert len(p0[num])==len(p1[num])==valid
        raw={x['xref']:x for x in original}
        paper={k:(raw[k]['page'],v)for k,v in profile(original,p0).items()}
        strict={k:v for k,v in truth.body.items()if k not in paper}
        def match(taken,body,quotes,positions,full):
            def items(ary):return ary if full else [dict(x,msg='',author='')for x in ary]
            return {x['xref']for x in union_match(items(truth.before),items(taken),body,quotes,positions)}
        for name,(dir,obs) in runs.items():
            data=results[name]=dict(run=obs['run'],state=obs['status'])
            if obs['status']!='ok':continue
            tool=name.removeprefix('recheck-').removesuffix('_all')
            output=dir/'out'/tool/entry/('suggested.pdf'if name.endswith('_all')else'raw.pdf')
            sig=signature(output);assert sig==obs['pdf']
            if sig not in memo:
                with fitz.open(output)as opened:found=scan(opened)
                nominal=vis(dst,[x for x in found if x['page']<len(dst)])
                pts=profile(found,p1)
                loc=match(found,truth.body,truth.letters,nominal,False)
                full=match(found,truth.body,truth.letters,nominal,True)
                covered=match(found,truth.body,paper,pts,False)
                author=match(found,truth.body,paper,pts,True)
                literal=match(found,strict,paper,pts,False)
                exactshape=match(found,truth.body,{}, {},False)
                memo[sig]=dict(pdf=sig,read=len(found),place=len(loc),full=len(full),cleanPlace=len(covered),cleanFull=len(author),literal=len(literal),geometry=len(exactshape),
                    gained=len(covered-loc),lost=len(loc-covered),better=len(author-full),worse=len(full-author))
            data.update(memo[sig])
            for k in ('place','full','read'):assert data[k]==sum(obs[k].values()),(name,k)
        record=dict(set=tag,version=version,book=entry,reg=reg,input=signature(src),eligible=len(paper),skipped=len(skipped),
                    observed=results)
        stage.lib=base
        stage.pin(base/(tag+'-'+version)/'cases'/(entry+'.json'),record)
def series(tag,version):
    digest=lock()
    folder=base/(tag+'-'+version)
    src=here/tag/('public.json'if version=='first'else'mount-follow/comparison.json')
    keys=read(src)['rows'];rows={}
    for task in sorted(k for k in keys if k.endswith('-inset')):
        path=folder/'cases'/(task+'.json')
        if not path.is_file():
            for i in range(2):
                log=folder/'log'/(task+'-'+str(i)+'.log')
                if log.exists():continue
                subprocess.run([sys.executable,here/'ramcheck.py','3420','31850'],stdout=subprocess.DEVNULL,check=True)
                log.parent.mkdir(exist_ok=True,parents=True)
                with log.open('xb')as out:
                    q=subprocess.run([sys.executable,'-X','faulthandler',__file__,'one',tag,version,task],stdout=out,stderr=subprocess.STDOUT,timeout=650)
                if q.returncode:print(task,'recheck',q.returncode,flush=True)
                if q.returncode==1 or path.exists():break
        v=read(path);assert v['reg']==digest and v['input']==signature(src)
        rows[task]=v
        print(len(rows),task,v['eligible'],v['skipped'],flush=True)
    stage.lib=base
    stage.pin(folder/'verified.json',dict(design=digest,entries=rows))
    print('sealed',digest,signature(folder/'verified.json'))
if __name__=='__main__':
    op,tag,version=sys.argv[1:4]
    assert tag in cohorts and version in ('first','later')
    if op=='one':test(tag,version,sys.argv[4])
    elif op=='series':series(tag,version)
