"""Re-open only failed input preparations without altering any trial."""
import world_register as reg
import acl_fetch
from pathlib import Path
original=reg.base
reg.base=acl_fetch.base=reg.here/'world-supplement'
import world_reference as make
from world_register import *
import acl_stage
from world_reference import lines,fitz,clean,gc,subprocess,traceback
import world_trial as trial
assert base==Path(os.environ['PF_LAB']).resolve()
fail=['he08','he15','he19','he22','hi05','hi17','hi22']
class IndependentPages(acl_stage.Index):
    def __init__(self,doc):
        self.text=[lines(p)for p in doc]
        self.data=[acl_stage.join(t)for t in self.text]
        self.first=[]
        for vals,chars in self.data:
            where=[]
            for string,ix in vals:
                start={}
                for n,i in enumerate(ix):start.setdefault(chars[i],n)
                where.append(start)
            self.first.append(where)
        self.pages=[[t[0][i][0]for t in self.data]for i in [0,1]]
    def unique(self,phrase,m):
        if not phrase or '\0'in phrase:return
        hit=None
        for number,s in enumerate(self.pages[m]):
            pos=s.find(phrase)
            if pos<0:continue
            if hit is not None or s.find(phrase,pos+1)>=0:return
            hit=number,pos
        return hit
def examine(k,files,rows):
    pairs=[]
    for path in files:
        data,status=clean(path)
        assert status=='ok'
        with fitz.open(stream=data,filetype='pdf')as doc:
            pairs.append(IndependentPages(doc))
    left,right=pairs
    nulls=[[s.count('\0')for s in idx.pages[0]]for idx in pairs]
    if k in fail:
        assert any(sum(s)for s in nulls)and not(original/'pairs'/k/'old.pdf').exists()
        return dict(nul=[sum(t)for t in nulls],pages=[len(t)for t in nulls])
    assert not any(sum(s)for s in nulls)
    for path,new in zip(files,pairs):
        with fitz.open(stream=clean(path)[0],filetype='pdf')as doc:
            check=acl_stage.Index(doc)
        assert check.text==new.text and check.data==new.data and check.first==new.first and check.pages==new.pages
    allmarks=[];seen=set()
    for row in rows:
        choice=make.recover(row,left)
        if isinstance(choice,str):continue
        page,pts,geom,mode=choice
        at=page,tuple(pts[0]),tuple(pts[-1])
        if at in seen:continue
        seen.add(at)
        expected=dict(source=page,before=pts,stratum='explicit'if row['v']else'dated')
        for j in (0,1):
            result=make.find(left,right,page,pts,j)
            if not isinstance(result,str):
                expected.update(kind=['printed','joined'][j],page=result[0],after=result[1],literal=j==0)
                break
        else:expected.update(kind='unknown',page=None,after=[],literal=False)
        allmarks.append(expected)
    allmarks.sort(key=lambda s:(s['source'],s['before'][0]))
    q=original/'pairs'/k/'truth.json'
    assert read(q)=={'case-%04d'%j:v for j,v in enumerate(allmarks,1)}
    return dict(same=len(allmarks),truth=sha(q))
def stage():
    assert sha(original/'combined.json')=='bf9dc58941b06a24a21096eeeb06ca7146a23ae3f8df4562c4c2bbc691ff8795'
    old=read(original/'combined.json')['books']
    assert fail==sorted(k for k,t in old.items()if t==dict(status='preparation',reason='AssertionError',at=69))
    assert make.Index==acl_stage.Index
    for f in ['selection.json','received.json','versions.json']:pin(base/f,(original/f).read_bytes())
    docs=read(base/'received.json')['entries']
    table=read(base/'versions.json')['items'];jobs=read(base/'selection.json')['jobs']
    def data(k):
        info=table[k]
        p=jobs[k]['paper']
        paths=[original/'source'/('pdf-'+p+'v'+str(info[q])+'.pdf')for q in ('start','final')]
        assert [sha(path)for path in paths]==[v['hash']for v in docs[k]]
        r=read(original/'selectors'/(k+'.json'))
        assert info['n']==len(r)
        return paths,r
    parent=sha(original/'combined.json')
    names=['world-plan.md','world_pages.py','world_register.py','world_reference.py','acl_stage.py','gold.py','acl_fetch.py','world_retry.py','world-extra.md','world_trial.py']
    proof=dict(code={f:sha(here/f)for f in names},source=sha(base/'received.json'),parent=parent,additional=fail)
    pin(base/'reference.json',proof)
    same={}
    for k,prev in sorted(old.items(),key=lambda x:x[0]in fail):
        if prev['status']=='download':continue
        dest=base/'validated'/(k+'.json')
        if not dest.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','3790','27500'],check=True,stdout=subprocess.DEVNULL)
            pin(dest,examine(k,*data(k)))
        line=same[k]=read(dest)
        if k not in fail:assert line==dict(same=old[k]['n'],truth=old[k]['truth'])
        print(k,line.get('same'),line.get('nul'),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    assert len(same)==18 and sum(s.get('same',0)for s in same.values())==176
    confirm=pin(base/'validated.json',same)
    make.Index=IndependentPages
    answers={}
    for k in fail:
        dest=base/'prepared'/(k+'.json')
        if not dest.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','3790','27500'],check=True,stdout=subprocess.DEVNULL)
            try:item=make.mark_edition(k,*data(k))
            except Exception as e:item=dict(status='preparation',reason=type(e).__name__,at=traceback.extract_tb(e.__traceback__)[-1].lineno)
            pin(dest,item)
        line=answers[k]=read(dest)
        print(k,line['status'],line.get('kind'),line.get('skip'),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    print('supplement',pin(base/'combined.json',dict(plan=sha(base/'reference.json'),verified=confirm,books=answers)))
if __name__=='__main__':
    k=sys.argv[1]
    if k=='prepare':stage()
    elif k=='finish':trial.acl_measure.full()
    elif k.startswith('score-'):trial.acl_measure.assess(k[6:])
    else:trial.acl_trial.trial(k)
