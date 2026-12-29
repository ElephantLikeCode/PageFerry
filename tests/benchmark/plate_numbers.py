"""Numerical checks shared by the release catalogue and its offline reader.
Only scores, opaque document IDs and original PDF hashes are necessary.
The two reader collections are clusters; do not pool them as random readers.
"""
from collections import Counter,defaultdict
from statistics import median
import math,re
def check(ok,tag):
    if not ok:raise ValueError('Reading-copy experiment: '+str(tag))
def quantiles(series):
    if not series:return {}
    values=sorted(series)
    return dict(n=len(values),lo=values[0],mid=round(median(values),6),hi=values[-1])
def metrics(m):
    history=defaultdict(Counter)
    sample=defaultdict(lambda:defaultdict(list))
    support=defaultdict(Counter)
    tools=['gamma','fixed','cloner','maforn']
    docs={f'n{c}{i:02d}'for c in [0,1]for i in range(16)}
    check(set(m['files'])==docs,'inventory')
    check(m['trial']=='ade7d9885196057244ea9c4de07184190b1767b32b6541140f30293a4478d33c','protocol')
    sets=['design','validation']
    for key,item in m['files'].items():
        group=sets[int(int(key[-2:])>=4)]
        check(item['group']==group and item['repo']==key[1],key)
        for label in ['source','paper']:
            check(re.fullmatch('[0-9a-f]{64}',item[label]),key)
        check(item['pages']>0 and item['native']==0,key)
        check(item['paint']<=item['pages'],key)
        for name in ['all',group,group+'-'+key[1]]:
            history[name].update(books=1,pages=item['pages'],paper=item['other'],paint=item['paint'],parser=item['skipped'],
                                 withPaint=int(item['paint']>0),noNative=int(item['native']==0))
        check(set(item['tools'])==(set(tools)if group=='design'else set()),key)
        for method,t in item['tools'].items():
            tag=support[method]
            tag.update(books=1,finished=int(t['done']),pdf=int(t['pdf']),prior=t['before'],after=t['after'],
                       changed=int(t['pdf']and t['after']!=t['before']),failed=int(not t['done']))
            check(t['before']>=0 and t['after']>=0,key)
        check(set(item['runs'])=={'direct','reverse','mixed'},key)
        for mode,row in item['runs'].items():
            total=Counter(books=1)
            dist=defaultdict(list)
            if row is None:
                check(mode!='direct'and (not item['paint']or item['omitted'].get(mode)),key)
                total.update(excluded=1,absent=item['paint'])
            else:
                outcome=row['outcome']
                check(outcome in ['ok','refused','timeout','noResult'],(key,outcome))
                ok=outcome=='ok'
                pdf=row['returned']
                check((not pdf or ok)and row['ms']>=0,key)
                total.update(ran=1,failed=int(not ok),empty=int(ok and not pdf),products=int(pdf),
                            preserved=int(pdf and row['original']),stamps=int(pdf and row['stamps']),
                            any=int(row['claimed']>0),complete=int(ok))
                if ok:dist['seconds'].append(round(row['ms']/1000,3))
                if pdf:dist['hidden'].append(row['peak'])
                for entry in row['rows']:
                    mode0=entry['status']
                    claim=entry['claim']
                    kind=entry.get('kind')
                    check(isinstance(claim,bool)and kind in [None,'image','vector'],key)
                    # A preview can have an exact owner even when the subsequent
                    # readback refuses to export the file. Retain those claims in
                    # workload only. The rendering score requires an actual PDF.
                    check(not claim or ok or outcome=='refused'and not pdf,key)
                    total['rejectedPreview']+=int(claim and not pdf)
                    total.update(proxy=int(bool(kind)),claim=int(claim),wrote=int(claim and pdf),
                               extra=int(claim and not kind),untested=int(mode0=='parser'))
                    if mode=='mixed':
                        check(mode0 in ['double','gone','number','marked','other'],(key,mode0))
                        total[mode0]+=1
                        total['hit_'+mode0]+=int(claim)
                        total['wrote_'+mode0]+=int(claim and pdf)
                        continue
                    known=False
                    if mode0=='measured':
                        def shape(mask):
                            check(len(mask)==6 and mask[0]>=25 and mask[1]>=0 and all(0<=x<=1 for x in mask[2:]),key)
                            return min(mask[3:5])>=.94
                        known=(entry['same'] and entry['anchors']>=.98 and entry['mae']<=.65 and
                              entry['bad']<=.005 and entry['local']<=3)
                        ideal=shape(entry['diff'])
                        total['compared']+=1
                        if known:
                            total.update(diff=int(ideal),A=1)
                            for metric,n in [('diff_iou',2),('diff_recall',3),('diff_precision',4)]:
                                dist[metric].append(entry['diff'][n])
                        else:
                            total['B_measure']+=1
                        if 'render'in entry:
                            check(claim and pdf and entry['samePage']and entry['diff'][0]==entry['render'][0],key)
                            fit=shape(entry['render'])
                            if known:
                                for metric,n in [('iou',2),('recall',3),('precision',4)]:dist[metric].append(entry['render'][n])
                                for metric in ['inside','average','delta','color']:dist[metric].append(entry[metric])
                                total.update(rendered=1,shape=int(fit),fidelity=int(fit and entry['delta']<=.14),
                                             inside=int(fit and entry['inside']<=.14),
                                             both=int(fit and ideal),rawOnly=int(not fit and ideal),appOnly=int(fit and not ideal))
                    if known:
                        total.update(proposed=int(claim),misplaced=int(claim and not entry['samePage']),
                                     withheld=int(not claim),baselineOnly=int(ideal and not claim))
                        total['known_'+kind]+=1
                    else:
                        total.update(unknown=1,uncertain=int(claim),unknownPrinted=int(claim and pdf),
                                     disagree=int(claim and entry.get('samePage')is False))
                check(total['proxy']==item['paint']and total['claim']==row['claimed'],(key,mode))
                if mode!='mixed':
                    check(total['proposed']+total['withheld']==total['A'],key)
                    check(total['unknown']+total['A']==len(row['rows']),key)
                    check(total['fidelity']<=total['inside']<=total['shape']<=total['rendered']<=total['proposed'],key)
                    total.update(hasA=int(total['A']>0),hasB=int(total['uncertain']>0),
                                 allA=int(bool(total['A'])and total['shape']==total['A']))
            for origin in ['all',group,group+'-'+key[1]]:
                cell=mode+'-'+origin
                history[cell].update(total)
                for title,v in dist.items():
                    check(all(math.isfinite(x)and x>=0 for x in v),title)
                    sample[cell][title].extend(v)
    return dict(counts={k:dict(c)for k,c in history.items()},tools={k:dict(c)for k,c in support.items()},
                ranges={k:{n:quantiles(v)for n,v in row.items()}for k,row in sample.items()})
