"""Retain the failed first e000 probe, record why a paired diagnostic
was unavailable on a changed-order page. Do not alter the scoring code."""
from surface_alt import *
key='179aae8f0b30691f3d5780562a849b59f9c6d24fc58fd36c8bf4552286a50125'
def sensitivity(tag,variant,entry):
    assert tag in cohorts and variant in ('first','later')
    manifest=plan()
    home=grade.lib=runner.lib=stage.lib=here/tag
    src=home/'public.json'if variant=='first'else home/'mount-follow/comparison.json'
    logs=home if variant=='first'else home/'mount-follow'
    info=read(src)['rows'][entry]
    k,kind=entry.split('-');assert kind=='inset'
    book=grade.targets()[k][kind]
    files=runner.path(k,kind)
    assert info['inputs']==book['inputs']==[signature(p)for p in files]
    memo={};data={};diagnostics={}
    with fitz.open(files[0])as old,fitz.open(files[1])as dst:
        ref=grade.prepare(old,dst,book,kind)
        original=scan(old)
        raw={x['xref']:x for x in original}
        p0={};p1={};skipped=0
        for num in sorted({x['page']for x in original}):
            valid=stage.check_fit(old[num],dst[num])
            if valid<0:skipped+=1;continue
            p0[num]=charpoints(old[num]);p1[num]=charpoints(dst[num])
            assert len(p0[num])==len(p1[num])==valid
        def labels(items,pages):return {k:(raw[k]['page'],v)for k,v in profile(items,pages).items()}
        paper=labels(original,p0)
        loose=labels(ref.before,p1)
        for name,obs in info['results'].items():
            record=data[name]=dict(run=obs['run'],state=obs['status'])
            if obs['status']!='ok':continue
            tool=name.split('_all')[0]
            output=logs/'out'/tool/entry/('suggested.pdf'if name.endswith('_all')else'raw.pdf')
            sig=signature(output);assert sig==obs['pdf']
            if sig not in memo:
                with fitz.open(output)as opened:observed=scan(opened)
                nominal=vis(dst,[x for x in observed if x['page']<len(dst)])
                projected=profile(observed,p1)
                values=assess(old,dst,book,ref,nominal,observed,projected,paper,loose)
                memo[sig]=dict(pdf=sig,seen=len(observed),**values)
            record.update(memo[sig])
            assert record['initial']==sum(obs['full'].values())and record['seen']==sum(obs['read'].values())
            if name=='pf099'and record['initial']!=record['seen']:
                verify=read(here/'inset-issues'/(tag+'-pf099')/'observed.json')['positions'][entry]
                with fitz.open(output)as opened:now=scan(opened)
                actual=profile(now,p1)
                alltext=vis(dst,now)
                cache={}
                for j,a in enumerate(verify,1):
                    x=original[a['nearest']-1];y=now[a['slot']-1];code=x['xref']
                    i=x['page']
                    assert x['kind']==y['kind']=='Highlight'and y['page']==i
                    if not (code in paper and code in loose and y['xref']in actual and code in ref.letters and y['xref']in alltext):
                        diagnostics[j]=dict(ordinal=a['slot'],absent=True,changed=i in book['orderChanged'],
                            original=code in paper,expected=code in loose,observed=y['xref']in actual)
                        continue
                    q,r,s=(set(u)for u in (paper[code][1],loose[code][1],actual[y['xref']]))
                    if i not in cache:cache[i]=[lines(old[i]),lines(dst[i])]
                    same=compact(at(cache[i][0],ref.letters[code][1]))==compact(at(cache[i][1],alltext[y['xref']]))
                    diagnostics[j]=dict(ordinal=a['slot'],source=len(q),target=len(s),miss=len(q-s),extra=len(s-q),
                        scalarMissing=len(r-s),scalarExtra=len(s-r),same=same)
        rec=dict(design=manifest,input=signature(src),set=tag,book=entry,raw=len(paper),
             transformed=len(loose),altered=skipped,observed=data,diagnostics=diagnostics)
        return pin(root/(tag+'-'+variant)/'case'/(entry+'.json'),rec)
def series(tag,variant):
    key=plan()
    assert tag in cohorts and variant in ('first','later')
    folder=root/(tag+'-'+variant)
    primary=here/tag/'public.json'if variant=='first'else here/tag/'mount-follow/comparison.json'
    first=read(primary)['rows']
    keys=[k for k in first if k.endswith('-inset')]
    # Prioritize the original gaps. Retain every other paper.
    keys.sort(key=lambda k:(first[k]['results'].get('pf099',{}).get('place')==first[k]['results'].get('pf099',{}).get('read'),k))
    rows={}
    for task in keys:
        path=folder/'case'/(task+'.json')
        if not path.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','3350','28500'],stdout=subprocess.DEVNULL,check=True)
            for n in range(2):
                log=folder/'log'/(task+'-'+str(n)+'.log')
                if log.exists():continue
                log.parent.mkdir(exist_ok=True,parents=True)
                with log.open('xb')as o:
                    job=subprocess.run([sys.executable,'-X','faulthandler',__file__,'case',tag,variant,task],stdout=o,stderr=subprocess.STDOUT,timeout=600)
                if job.returncode:
                    print(task,job.returncode,'inspect log',flush=True)
                    if job.returncode==1:break
                if path.is_file():break
            if not path.is_file():raise RuntimeError(task)
        v=read(path)
        assert v['set']==tag and v['design']==key and v['input']==signature(primary)
        rows[task]=v
        print(len(rows),task,len(v['diagnostics']),flush=True)
    print('sealed',pin(folder/'verified.json',dict(design=key,entries=rows)))
if __name__=='__main__':
    assert plan()==key
    assert sys.argv[2:4]==['library','first']
    if sys.argv[1]=='case':print(sensitivity(*sys.argv[2:]))
    elif sys.argv[1]=='series':series(*sys.argv[2:])
