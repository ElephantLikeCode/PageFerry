"""Post hoc measurement on public PSF inputs, not used for rankings.
Keep all locked outcomes. For each engine, replay the grader with an
observer, checking equality with every recorded row in the input pass.
"""
from pathlib import Path
import os,sys,csv,io
if Path(os.environ['PF_LAB']).name=='python-chapters':
    import chapter_trial
from manual_eval import *
from manual_fetch import digest
import manual_eval as tracker
import manual_collate as col
from collections import Counter
import grade
widths=DATA/'width'
plan=dict(code=sha(HERE/'width_analysis.py'),note=sha(HERE/'width_analysis.md'),grader=sha(HERE/'manual_eval.py'),
          judge=sha(HERE/'grade.py'),registration=sha(DATA/'registration.json'))
assert DATA.name in ('python-manuals','python-chapters')and tracker.DATA==DATA
def examine(d,files,tool,scene,folder,doc,cache):
    expected=read(folder/'scores'/(d.name+'-'+tool+'.json'))
    tracker.DATA=judge.DATA=folder
    assert expected['receipt']==check(d,tool)
    assert expected['grader']==plan['grader']and expected['registration']==plan['registration']
    fn=judge.evaluate
    def observe(label,v,loc,status,*args,**kw):
        r=fn(label,v,loc,status,*args,**kw)
        if not loc or v['page']is None or loc[0]!=v['page']or r['result']not in ('extra','partial','shift','disjoint','blank'):return r
        p,points=loc
        a=set(map(tuple,v['after']));b=set(map(tuple,points))
        assert len(a-b)==r['missing']and len(b-a)==r['extra']
        if p not in cache:cache[p]=lines(doc[p])
        def extent(ij):
            i,j=ij
            _,(l,_,right,_)=cache[p][i][1][j]
            return abs(right-l)
        r['_width']=[len(a-b),len(b-a),sum(extent(q)==0 for q in a-b),sum(extent(q)==0 for q in b-a),
                     sum(extent(q)>0 for q in a&b)]
        return r
    judge.evaluate=observe
    try:result=positions(d,files,tool,doc,cache)
    finally:
        judge.evaluate=fn
        tracker.DATA=judge.DATA=DATA
    matched=[];metrics=[]
    for z in result['rows']:
        signal=z.pop('_width',None)
        if signal and z['method']in col.methods(tool):
            i=int(z['id'].split('-')[-1])
            metrics.append([d.name,i,z['method'],scene,z['result'],*signal])
        matched.append(z)
    assert matched==expected['rows'],(scene,d.name,tool)
    return metrics
def inventory(d,final):
    for stage in ['first','activation','guarded']:
        folder=DATA if stage=='first'else DATA/stage
        if stage!='first'and not (folder/'book.json').exists():continue
        for tool in tools:
            file=folder/'scores'/(d.name+'-'+tool+'.json')
            if not file.is_file():
                if final and stage=='first':raise ValueError(str(file.name))
                continue
            yield stage,folder,tool,file
def work(final):
    freeze()
    record(widths/'plan.json',plan)
    checked={};items=[];modes=Counter()
    if final:
        assert (DATA/'guarded/book.json').exists()
        if DATA.name=='python-manuals':assert (DATA/'activation/book.json').exists()
    for g in groups:
        for d,files,x in available(g):
            seq=list(inventory(d,final));target=None;cache={}
            try:
                for stage,folder,t,file in seq:
                    key=stage+'-'+d.name+'-'+t
                    dest=widths/'checked'/(key+'.json')
                    if not dest.is_file():
                        if target is None:
                            subprocess.run([sys.executable,HERE/'ramcheck.py','3900' if d.name.startswith('m23')else'3201','30000'],check=True,stdout=subprocess.DEVNULL)
                            target=fitz.open(files[1])
                        result=examine(d,files,t,stage,folder,target,cache)
                        record(dest,dict(plan=sha(widths/'plan.json'),rows=result,score=sha(file)))
                    done=read(dest)
                    assert done['score']==sha(file)and done['plan']==sha(widths/'plan.json')
                    checked[stage+'/'+t+'/'+d.name]=done['score']
                    items+=done['rows'];modes[stage]+=1
            finally:
                if target is not None:target.close()
            gc.collect();fitz.TOOLS.store_shrink(84)
            if seq:print('checked',d.name,dict(modes),len(items),flush=True)
    if not final:return
    data=io.StringIO()
    writer=csv.writer(data,lineterminator='\n')
    writer.writerow('pair number method stage result missing extra zero_missing zero_extra positive_overlap'.split())
    writer.writerows(items)
    body=data.getvalue().encode()
    pin(widths/'observed.csv',body)
    record(widths/'proof.json',dict(plan=sha(widths/'plan.json'),tested=checked,rows=digest(body),n=len(items)))
if __name__=='__main__':work('complete'in sys.argv)
