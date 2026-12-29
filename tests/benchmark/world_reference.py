"""Recover actual, anonymous selected spans. The input PDF contains numbered
highlights, not the original text of any annotation. No ranking score here."""
from world_register import *
from acl_stage import clean,annotate,Index,fitz,lines,Counter,find,compact,flat_at,gc,subprocess,traceback
assert base==Path(os.environ['PF_LAB']).resolve()
def recover(row,A):
    word=compact(row['exact'])
    if not word or any(x in word for x in ('\0','\ufffd')):return 'encoding'
    prefix=compact(row['pre'])
    suffix=compact(row['post'])
    for m in (0,1):
        for limit in (32,16,8,0):
            pre=prefix[-limit:]if limit else''
            post=suffix[:limit]if limit else''
            target=pre+word+post
            if '\0'in target:continue
            if len(target)<8 and len(word)<8:continue
            idx=A.unique(target,m)
            if idx is None:continue
            pg,l=idx
            if row['page']is not None and row['page']!=pg:return 'page'
            i=l+len(pre)
            if limit==0:
                # Never transfer a quote unsupported by its original context
                # to a different section just because the target is unique.
                if prefix and A.pages[m][pg][max(0,i-min(len(prefix),4)):i]!=prefix[-4:]:continue
                j=i+len(word)
                if suffix and A.pages[m][pg][j:j+4][:len(suffix)]!=suffix[:4]:continue
            choice=A.point(pg,i,i+len(word),m)
            if not choice:return 'geometry'
            pts,geom=choice
            assert flat_at(A.text[pg],pts,m)==word
            return pg,pts,geom,('context'if limit else'unique')+str(m)
    return 'notUniqueOrNotPresent'
def mark_edition(key,paths,observations):
    old,o=clean(paths[0]);new,v=clean(paths[1])
    if (o,v)!=('ok','ok'):return dict(status='preflight',reasons=[o,v])
    with fitz.open(stream=old,filetype='pdf')as a,fitz.open(stream=new,filetype='pdf')as b:
        A=Index(a);B=Index(b)
        locations=set();missing=Counter();flow=Counter();measures=[];ways=Counter()
        for row in observations:
            pos=recover(row,A)
            if isinstance(pos,str):missing[pos]+=1;continue
            page,pts,geom,route=pos
            position=page,tuple(pts[0]),tuple(pts[-1])
            if position in locations:
                missing['duplicate']+=1;continue
            locations.add(position);ways[route]+=1
            slot=dict(source=page,before=pts,stratum='explicit'if row['v']else'dated')
            result=find(A,B,page,pts,0)
            if isinstance(result,str):
                second=find(A,B,page,pts,1)
                if isinstance(second,str):
                    flow[result+'/'+second]+=1
                    slot.update(kind='unknown',page=None,after=[],literal=False)
                else:slot.update(kind='joined',page=second[0],after=second[1],literal=False)
            else:slot.update(kind='printed',page=result[0],after=result[1],literal=True)
            measures.append((slot,geom))
        assert len(measures)+sum(missing.values())==len(observations)
        counts=dict(source=len(a),target=len(b),selectors=len(observations),skip=dict(missing),recovered=dict(ways),unknown=dict(flow))
        if not measures:return dict(status='empty',**counts)
        measures.sort(key=lambda z:(z[0]['source'],z[0]['before'][0]))
        annotated=annotate(a,measures)
        slots={'case-%04d'%j:t for j,(t,_)in enumerate(measures,1)}
        kinds=Counter(q['kind']for q in slots.values())
        folder=base/'pairs'/key
        filesig=[pin(folder/'old.pdf',annotated),pin(folder/'new.pdf',new)]
        with fitz.open(stream=annotated,filetype='pdf')as reopened:
            assert [lines(p)for p in reopened]==A.text
        assert not any(list(p.annots())for p in b)
        lock=dict(n=len(slots),input_sha256=filesig,gold=pin(folder/'truth.json',slots),group='edition',personal=False,split='hold',original=[sha(z)for z in paths],kind=dict(kinds))
        return dict(status='ok',lock=pin(folder/'lock.json',lock),n=len(slots),kind=dict(kinds),input=filesig,truth=lock['gold'],**counts)
def stage():
    table,jobs=history()
    receipt=read(base/'received.json')
    assert table['cohort']==receipt['cohort']and sha(base/'versions.json')==receipt['versions']
    entries=receipt['entries']
    assert set(entries)=={k for k,v in table['items'].items()if v['status']=='eligible'}
    proof=dict(code={f:sha(here/f)for f in ['world-plan.md','world_pages.py','world_register.py','world_reference.py','acl_stage.py','gold.py','acl_fetch.py']},source=sha(base/'received.json'))
    pin(base/'reference.json',proof)
    answers={}
    for k,records in sorted(entries.items()):
        dest=base/'prepared'/(k+'.json')
        info=table['items'][k]
        if not dest.exists():
            if len(records)!=2 or any(z['status']!='ok'for z in records):pin(dest,dict(status='download'))
            else:
                name=jobs[k]['paper']
                paths=[base/'source'/('pdf-'+name+'v'+str(info[f])+'.pdf')for f in ('start','final')]
                assert [sha(p)for p in paths]==[z['hash']for z in records]
                published=read(base/'selectors'/(k+'.json'))
                assert len(published)==info['n']and all(r['paper']==name and r['v']in (0,info['start'])for r in published)
                subprocess.run([sys.executable,here/'ramcheck.py','3790','27500'],check=True,stdout=subprocess.DEVNULL)
                try:tag=mark_edition(k,paths,published)
                except Exception as error:
                    tag=dict(status='preparation',reason=type(error).__name__,at=traceback.extract_tb(error.__traceback__)[-1].lineno)
                pin(dest,tag)
        x=answers[k]=read(dest)
        print(k,x['status'],x.get('kind',{}),x.get('skip',{}),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    ok=[s for s in answers.values()if s['status']=='ok']
    print('accepted',len(ok),sum(x['n']for x in ok),pin(base/'combined.json',dict(plan=sha(base/'reference.json'),books=answers)))
if __name__=='__main__':stage()
