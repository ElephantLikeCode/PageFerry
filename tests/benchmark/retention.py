"""Metadata of unambiguous native matches. No contents in the results."""
from surface_alt import *
base=here/'retention'
def signed():
    stage.lib=base
    scripts='retention.py retention.md second_stage.py second_grade.py second_runner.py direct_original.py copy_grade.py native_pairs.py surface_alt.py'.split()
    proof=dict(scripts={n:signature(here/n) for n in scripts},records={tag:{n:signature(here/tag/(n+'.json'))
        for n in ['public','retry/results','register']}for tag in cohorts},
        apps={n:signature(here/(n+'-study.json'))for n in ['form','policy']})
    return stage.pin(base/'protocol.json',proof)
def summary(items):
    c=Counter()
    for x in items:
        c.update(n=1,author=int(bool(x['author'])),note=int(bool(x['msg'])),
            both=int(bool(x['author']and x['msg'])),restricted=int(bool(x['flags']&(64|128|512))))
    return dict(c)
def classify(pairs,keys):
    c=Counter()
    for i in keys:
        x,y=pairs[i]
        c.update(n=1,preserved=int(x['author']==y['author']and x['msg']==y['msg']))
        for part,k in [('author','author'),('msg','note')]:
            a,b=x[part],y[part]
            case=('Same'if a==b else'Changed'if b else'Lost')if a else('Added'if b else'Blank')
            c[k+case]+=1
        diff=x['flags']^y['flags']
        c.update(sameFlags=int(not diff),differentPrint=int(bool(diff&4)),differentLocks=int(bool(diff&(64|128|512))))
    return dict(c)
def pair(left,right,source,target):
    a=collections.defaultdict(list);b=Counter()
    for i,x in enumerate(left):
        for j,y in enumerate(right):
            if x['kind']!=y['kind']or x['page']+1!=y['page']:continue
            glyph=source.get(x['xref'])
            if same(x['pts'],y['pts'])or(glyph and glyph==target.get(y['xref'])):
                a[i].append(j);b[j]+=1
    return {i:(left[i],right[vs[0]]) for i,vs in a.items() if len(vs)==1 and b[vs[0]]==1},len(a)
def probe(tag,phase,key):
    assert key.endswith('-cover')
    stamp=signed()
    home=runner.lib=grade.lib=stage.lib=here/tag
    main=home/'public.json';origin=read(main)['rows'][key]
    own=origin['results']['pf099'];runs={}
    if phase=='first':
        runs={k:(home,v)for k,v in origin['results'].items()if not k.endswith('_all')}
        for case,v in read(home/'retry/results.json')['trials'].items():
            task,method=case.split('/')
            if task!=key:continue
            assert origin['results'][method]['status']=='failed'
            runs['retry-'+method]=(home/'retry',v['results'][method])
    else:
        runs['pf099']=(home,own)
        for kind in ('form','policy'):
            loc=home/('mount-follow'if kind=='form'else'policy-follow')
            name='pf0'+('form'if kind=='form'else'reader')
            entry=read(loc/'comparison.json')['rows'][key]
            assert entry['inputs']==origin['inputs']and entry['reference']==own['run']
            runs[name]=(loc,entry['results'][name])
    files=runner.path(key.split('-')[0],'cover');assert origin['inputs']==[signature(p)for p in files]
    with fitz.open(files[0])as old,fitz.open(files[1])as target:
        allmarks=scan(old);x=[v for v in allmarks if not v['parent']and not v['role']]
        assert len(allmarks)==sum(origin['keep'].values())and len(old)+1==len(target)
        anchors=vis(old,x)
        out={};matches={};memo={}
        for name,(folder,r)in runs.items():
            mode=name.removeprefix('retry-')
            d=out[name]=dict(state=r['status'],run=r['run'])
            matches[name]={}
            if r['status']!='ok':continue
            path=folder/'out'/mode/key/'raw.pdf'
            token=d['pdf']=signature(path)
            assert token==r['pdf']
            if token not in memo:
                with fitz.open(path)as new:
                    assert len(new)==len(target)
                    obj=scan(new);y=[v for v in obj if not v['parent']and not v['role']]
                    assert len(obj)==sum(r['read'].values())
                dest=vis(target,y)
                memo[token]=pair(x,y,anchors,dest)
            m,n=memo[token]
            matches[name]=m
            d.update(unambiguous=classify(m,m),possible=n)
            assert len(m)<=sum(r['place'].values())
        ref=matches['pf099']
        for name,m in matches.items():
            ix=set(ref)&set(m)
            out[name].update(onCommon=classify(m,ix),baseline=classify(ref,ix))
    stage.lib=base
    stage.pin(base/(tag+'-'+phase)/'items'/(key+'.json'),
        dict(reg=stamp,label=tag,phase=phase,key=key,sources=summary(x),all=len(allmarks),observations=out))
def series(tag,phase):
    reg=signed()
    folder=base/(tag+'-'+phase)
    table=read(here/tag/'public.json')['rows'];done={}
    for key in sorted(k for k in table if k.endswith('-cover')):
        file=folder/'items'/(key+'.json')
        if not file.exists():
            for i in range(2):
                path=folder/'log'/(key+'-'+str(i)+'.log')
                if path.exists():continue
                subprocess.run([sys.executable,here/'ramcheck.py','3480','31922'],check=True,stdout=subprocess.DEVNULL)
                path.parent.mkdir(exist_ok=True,parents=True)
                with path.open('xb')as log:
                    job=subprocess.run([sys.executable,'-X','faulthandler',__file__,'one',tag,phase,key],stdout=log,stderr=subprocess.STDOUT,timeout=600)
                if job.returncode:print(key,'status',job.returncode,flush=True)
                if job.returncode==1 or file.exists():break
        info=read(file)
        assert info['reg']==reg and info['key']==key
        done[key]=info
        print(tag,phase,len(done),key,flush=True)
    stage.lib=base
    print(reg,stage.pin(folder/'outcome.json',dict(registered=reg,records=done)),flush=True)
if __name__=='__main__':
    op,tag,phase=sys.argv[1:4]
    assert phase in ('first','later')and tag in cohorts
    if op=='series':series(tag,phase)
    elif op=='one':probe(tag,phase,sys.argv[4])
