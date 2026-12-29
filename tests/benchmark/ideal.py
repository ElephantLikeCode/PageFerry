"""Retrospective ceiling, with correction locations supplied AFTER the
regular paired run. Count every incorrect or absent mark, no human timings."""
from grade import *
from run import sha,save,read
from gamma_review import Client,solve,pos,coords_for
group=os.environ.get('PF_GROUP','hold')
assert group in ('hold','confirm')
root=DATA/('oracle'if group=='hold'else'oracle-more')
def rects_on_page(page,t):
    boxes,txt=coords_for(page,t['after'])
    pts=[]
    for rect in boxes:
        for v in fitz.Rect(rect).quad:
            p=v*~page.transformation_matrix
            pts.extend([p.x,p.y])
    return boxes,txt,pts
def review(tool):
    gamma=None
    if tool=='gamma':gamma=Client()
    for d,files,hashes in available(group):
        dest=root/tool/d.name;dest.mkdir(parents=True,exist_ok=True)
        record=read(folder/(d.name+'-'+tool+'.json'))
        assert record['state']=='ok'
        key=read(d/'truth.json')
        scores={m:{r['id'].split('/')[-1]:r for r in record['rows']if r['method']==m} for m in set(t['method']for t in record['rows'])}
        default=scores[tool+'_plain' if gamma else tool]
        chosen=scores[tool+'_all']
        assert set(key)==set(default)==set(chosen)
        with fitz.open(files[1])as doc:
            if gamma:
                if (dest/'all.pdf').exists():continue
                _,rows,flags=solve(*files,d.name,dest,gamma)
                lookup={annotation_key(b['content']):b for b in rows}
                assert len(lookup)==len(key)
                chk,_=read_export(dest/'suggested.pdf',doc,{},key)
                for k,t in key.items():
                    pts=chk.get(k,[])
                    out=evaluate('repeat',t,pts[0][0]if pts else None,'',multiple=len(pts)>1)
                    assert out['pred']==chosen[k]['pred'] and flags[lookup[k]['id']]==default[k]['status'],(d.name,k)
                for mode in ('flagged','all'):
                    for k,t in key.items():
                        original=default[k]
                        if (mode=='flagged')==(original['status']=='plain'):continue
                        if chosen[k]['result']=='exact':continue
                        page=doc[t['page']]
                        r,txt,xy=rects_on_page(page,t)
                        gamma.change(lookup[k],pos(page,r),txt)
                    gamma.export(dest/(mode+'.pdf'))
            else:
                guide={}
                for k,t in key.items():
                    page=doc[t['page']]
                    r,txt,xy=rects_on_page(page,t)
                    guide[k]=dict(page=t['page'],automatic=default[k]['status']=='same',first=chosen[k]['result']=='exact',raw=xy)
                save(dest/'guide.json',guide)
        print(tool,d.name,'ready',flush=True)
def score(tool):
    totals=Counter()
    for d,files,hashes in available(group):
        record=read(folder/(d.name+'-'+tool+'.json'))
        truth=read(d/'truth.json');totals['total']+=len(truth)
        dest=root/tool/d.name
        primary={r['id']:r for r in record['rows']if r['method']==('gamma_plain' if tool=='gamma' else tool)}
        first={r['id']:r for r in record['rows']if r['method']==tool+'_all'}
        totals['flagged']+=sum(not r['pred'] for r in primary.values())
        totals['flagged_fix']+=sum(not r['pred']and first[k]['result']!='exact'for k,r in primary.items())
        totals['fix']+=sum(r['result']!='exact'for r in first.values())
        with fitz.open(files[1])as doc:
            cache={}
            for mode in ('flagged','all'):
                path=dest/(mode+'.pdf')
                assert path.exists(),path.name+d.name
                written,probs=read_export(path,doc,cache,truth)
                assert not probs
                for k,ref in truth.items():
                    v=written.get(k,[])
                    if len(v)==1 and v[0][0]==(ref['page'],ref['after'])and v[0][1]:
                        totals[mode+'_exact']+=1
                    elif not v:totals[mode+'_missing']+=1
                    else:totals[mode+'_off']+=1
    print(tool,dict(totals),flush=True)
    save(root/(tool+'.json'),dict(totals))
if __name__=='__main__':
    (score if sys.argv[1]=='score' else review)(sys.argv[2])
