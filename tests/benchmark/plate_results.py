"""Create the public record. Never include author text, marks,
geometry, PDF contents, page numbers or user material in the archive.
"""
from plate_study import check,pair,verify,evaluate,base,r,read,sha,fixed
from plate_numbers import metrics
import sys
def pack():
    people=check()
    seal=read(base/'arch.json')
    assert all(sha((r/k).read_bytes())==h for k,h in seal['code'].items())
    assert sha((base/'second.json').read_bytes())==seal['plan']
    prior=read(base/'support/lock.json')
    books={}
    missing=[]
    for key,src in people.items():
        ctrl=src['synthetic']
        assert 'derived_error'not in src and src['status']=='ready'and not src['native']
        item=books[key]=dict(group=src['part'],repo=key[1],source=src['original'],paper=src['reference'],pages=src['pages'],
                        native=src['native'],other=src['size'],skipped=ctrl['unassessed'],paint=len(ctrl['items']),
                        runs={},tools={},omitted={},urls=src['url'])
        for mode in ['direct','reverse','mixed']:
            if not pair(key,src,mode):
                item['runs'][mode]=None
                item['omitted'][mode]='oversize'if ctrl.get('oversize')else ctrl.get(mode,{}).get('status','noCarrier')
                continue
            path=base/mode/(key+'.measurement')
            if not path.exists():
                missing.append((mode,key));continue
            data=verify(key,src,mode)
            assert data
            obs=evaluate(key,src,mode)
            assert obs['returned']==bool(data.get('output')) and obs['source']==item['pages']
            assert obs['claimed']==len(data.get('rows',[]))
            out=item['runs'][mode]={k:obs[k]for k in ['outcome','claimed','returned','ms']}
            if out['returned']:
                out.update(original=obs['original'],stamps=obs['stamps'],peak=obs['hidden_peak'],output=data['output'])
            out.update(rows=[],target=obs['target'],inputs=data['inputs'],proof=sha(path.read_bytes()),trial=obs['trial'])
            assert obs['trial']==sha((base/mode/(key+'.json')).read_bytes())
            assert len({v['i']for v in obs['items']})==len(obs['items'])
            for entry in obs['items']:
                keep={k:entry[k]for k in ('status','kind','same','mae','bad','local','diff','render','delta','inside','average','color')if k in entry}
                if entry.get('translation'):keep.update(anchors=entry['translation'][2])
                if entry.get('j')is not None:keep.update(samePage=entry.get('claim')==entry['j'])
                keep['claim']=entry.get('claim')is not None
                out['rows'].append(keep)
        if src['part']=='design':
            assert prior['books'][key]==[src['original'],src['reference']]
            for tool in prior['tools']:
                f=base/'support'/tool/key
                if not(f/'measured.json').is_file():
                    missing.append((tool,key));continue
                rec=read(f/'measured.json')
                assert rec['inputs']==prior['books'][key]and rec['tool']==tool
                if 'product'in rec:assert sha((f/'raw.pdf').read_bytes())==rec['product']
                item['tools'][tool]=dict(before=rec['prior'],done=rec['run']=='finished',pdf='new'in rec,
                      after=rec.get('new',0),status=rec['run'],receipt=sha((f/'measured.json').read_bytes()))
    if missing:
        from collections import Counter
        print('waiting',dict(Counter(k for k,n in missing)),flush=True)
        return
    record=dict(files=books,trial=sha((base/'arch.json').read_bytes()),qa=seal['reader'],release=seal['release'],
        citations=sha((base/'plan.json').read_bytes()),catalogue=sha((base/'catalogue.json').read_bytes()),
        calculator=sha((r/'plate_numbers.py').read_bytes()),packing=sha((r/'plate_results.py').read_bytes()),
        tools=sha((base/'support/lock.json').read_bytes()),code=seal['code'])
    totals=metrics(record)
    fixed(base/'scores.json',record)
    fixed(base/'verified.json',dict(source=sha((base/'scores.json').read_bytes()),**totals))
    for key,u in totals['counts'].items():
        if key.endswith('validation')or key in ['all','design']:print(key,u)
    print('support',totals['tools'])
if __name__=='__main__':pack()
