"""Count secondary recovery on visible placed forms. No public page locations."""
from wrapper_run import *
from statistics import median
names=['pf088','pf090','whole_vector','pixel_mask']
def summarize(block,raw):
    counts=Counter(documents=1,proxies=len(block['cases']),parser=len(block['errors']))
    for item in block['cases']:
        counts[item['state']]+=1
        if item['unusedResourcePeak']>0:counts['rounding']+=1
        if 'probeError'in item:counts['oracleFailure']+=1
        if 'residual'in item and item['residual']:
            x=item['residual']
            counts.update(neighbor=1,printing=x['printed'],bleed=x['contamination'],affected=int(x['contamination']>24))
    labels={}
    for label in names:
        rows=[]
        native=label in raw
        if native:
            z=raw[label]
            claims={x['old']-1:x['page']-1 for x in z.get('rows',[])}
            present={item['source']for item in block['cases']}
            otherClaim=len(set(claims)-present)
            saved=bool(z.get('output'))
            other=block['others'][label]
            assert other==(otherClaim if saved else 0)
        else:
            other=0;otherClaim=0
        summary=Counter(other=other,outside=otherClaim)
        if native:
            summary.update(files=int(saved),intact=int(block['integrity'].get(label,False)),
                        offered=len(claims),returned=block['written'][label],failed=int(bool(z.get('runner')or z.get('err'))))
        for item in block['cases']:
            truth=item['owner']
            assert (truth!=None)==(item['state']=='confirmed')
            data=item.get('tests',{}).get(label)
            if native:
                proposal=claims.get(item['source']);placed=item['claims'][label]
                assert placed==(proposal if saved else None)
            else:
                proposal=placed=truth if data else None
            checked=bool(data and all(str(i)in data and data[str(i)]['condition']=='ok'for i in (2,3)))
            assert not data or placed==truth and truth!=None
            active=placed!=None
            if proposal!=None:summary['nominated']+=1
            if active:summary['written']+=1
            if active and truth is None:summary['unverified']+=1
            if active and truth!=None and placed!=truth:summary['misplaced']+=1
            if active and truth!=None and placed==truth:summary['located']+=1
            if checked:
                summary['pair']+=1
                summary['both']+=int(all(data[k]['faithful']for k in ('2','3')))
                for k in ('2','3'):
                    summary['shape'+k]+=int(data[k]['shape'])
                    summary['precise'+k]+=int(data[k]['faithful'])
            values={s:dict(iou=z['coverage'][2],precision=z['coverage'][4],recall=z['coverage'][3],
                            colour=z['delta'],strict=z['faithful'],shape=z['shape'])for s,z in (data or{}).items()if z['condition']=='ok'}
            rows.append(dict(state=item['state'],offered=proposal!=None,printed=active,placed=bool(active and truth!=None and placed==truth),
                         audit=checked,visual=values))
        if native:
            assert summary['written']+other==summary['returned']
            assert summary['nominated']+otherClaim==summary['offered']
        labels[label]=dict(summary=dict(summary),pages=rows)
    return dict(counts=dict(counts),labels=labels)
def main():
    p=prep()
    ref=read(base/'canvas.json')
    assert p['jobs']==ref['jobs']and signature(base/'canvas.json')==p['earlier']
    items={}
    for key,j in p['jobs'].items():
        if 'design'in sys.argv and not j['inspection']:continue
        a,b=paths(j)
        sources={name:base/('ink'+name[-2:]+'-'+j['mode'])/(j['id']+'.json')for name in names[:2]}
        if not all(f.is_file()for f in sources.values()):
            if 'partial'in sys.argv:continue
            raise ValueError('waiting for '+key)
        raw={k:read(f)for k,f in sources.items()}
        for n,rec in raw.items():
            archive=p if n=='pf090'else ref
            assert rec['inputs']==[j['source'],j['target']]and rec['app']==archive['reader']
            assert rec.get('output')==(signature(sources[n].with_suffix('.pdf'))if rec.get('output')else None)
        out=base/'wrappers'/(key+'.json')
        if not out.exists():
            if any(z.get('output')for z in raw.values())or a.stat().st_size+b.stat().st_size>20*2**20:
                subprocess.run([sys.executable,here/'ramcheck.py','3700','26500'],check=True,stdout=subprocess.DEVNULL)
            results=measure(a,b,sources)
            save(out,dict(grade=results,reader={k:signature(f)for k,f in sources.items()},lock=signature(base/'canvas90.json')))
        detail=read(out)
        assert detail['reader']=={k:signature(f)for k,f in sources.items()}and detail['lock']==signature(base/'canvas90.json')
        public=summarize(detail['grade'],raw)
        items[key]=dict(mode=j['mode'],phase='design'if j['inspection']else'validation',audit=signature(out),
                        reader=detail['reader'],**public)
        print(key,items[key]['phase'],public['counts'],public['labels']['pf090']['summary'].get('both',0),flush=True)
        fitz.TOOLS.store_shrink(97);gc.collect()
    if len(items)==len(p['jobs']):
        book=dict(lock=signature(base/'canvas90.json'),items=items)
        save(base/'wrappers.json',book)
        print('done',signature(base/'wrappers.json'),flush=True)
    elif not ('partial'in sys.argv or 'design'in sys.argv):raise ValueError('missing')
if __name__=='__main__':main()
