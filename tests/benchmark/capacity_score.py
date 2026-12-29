"""Separate capacity measurement. Report both verifiable and unresolved
transfers. Do not treat a locator suggestion as an exported note."""
from grade import *
from run import save
def check(tag):
    (d,files,sigs),=available('full')
    out=DATA/'outputs'/tag/d.name
    if not (out/'run.json').exists():return
    run=read(out/'run.json')
    assert run['input_sha256']==sigs
    for name,h in run.get('out',{}).items():assert sha(out/name)==h
    lock=read(d/'lock.json')
    assert lock['gold']==sha(d/'truth.json')
    truth=read(d/'truth.json')
    assert len(truth)==400
    n=sum('page'in z for z in truth.values())
    row={k:run[k] for k in ['sec','peak_tree_mib','ok','problem','written','total','network','scan_ms','overall_ms','build']if k in run}
    row.update(eligible=n,selected=len(truth))
    if not row['ok']:return {tag:row}
    with fitz.open(files[1])as pdf:
        ref=[len(pdf),len(pdf.get_toc()),sum(len(p.get_links())for p in pdf)]
        cache={};res={}
        if (out/'raw.pdf').exists():
            found,errors=read_export(out/'raw.pdf',pdf,cache,truth)
            with fitz.open(out/'raw.pdf')as dst:
                observed=[len(dst),len(dst.get_toc()),sum(len(p.get_links())for p in dst)]
                row.update(base=ref,output=observed,issues=dict(errors),sameToc=pdf.get_toc()==dst.get_toc())
            if tag.startswith('pf'):
                assert len(found)==run['written'] and len(truth)==run['total'] and not run['errors']
            variants={tag:found}
            if tag in ('gamma','gamma_long'):
                flags={annotation_key(x['note']):x['status']for x in read(out/'flags.json')}
                variants[tag+'_plain']={k:a for k,a in found.items()if flags.get(k)=='plain'}
        else:
            a=read(out/'positions.json')
            versions=['new_anchor']if tag=='pdfanno'else['recommended','top']
            variants={}
            for v in versions:
                found={}
                for r in (a['results']if tag=='pdfanno'else a):
                    k=annotation_key(r['old_anchor'].get('note')or'')if tag=='pdfanno'else r['key']
                    pos=((r.get('positions')or[None])[0]if v=='top'else r.get(v))
                    if tag=='pdfanno'and pos and not pos.get('quads'):continue
                    if not pos:continue
                    assert k in truth and k not in found
                    found[k]=[(proposal(tag,pos,pdf,cache),None,False)]
                variants[tag+('_top'if v=='top'else'')]=found
        for name,values in variants.items():
            stat=Counter();unknown=Counter();types=defaultdict(Counter);detail=[]
            for key,z in truth.items():
                result=values.get(key,[])
                if result:
                    item,body,_=result[0]
                    if body==False:stat['note_change']+=1
                    if len(result)>1:stat['multiple']+=1
                else:item=None
                if 'page'in z:
                    t=evaluate(name,z,item,'',multiple=len(result)>1)
                    stat[t['result']]+=1;types[z['kind']][t['result']]+=1
                    if t['near']:stat['near']+=1
                    detail.append(dict(id=key,kind=z['kind'],outcome=t['result'],f=t['f']))
                else:
                    u='no_placement'
                    if item:
                        loc,pts=item
                        u='other'
                        if loc>=0 and pts and loc in cache and pts[0][0]<10**6:
                            with fitz.open(files[0])as before:
                                if compact(at(lines(before[z['source']]),z['before']))==compact(at(cache[loc],pts)):u='literal_only'
                    unknown[u]+=1;detail.append(dict(id=key,kind=z['kind'],outcome='unverified_'+u))
            rec=dict(row,provided=len(values),decisions=dict(stat),unknown=dict(unknown),types={k:dict(t)for k,t in types.items()})
            rec.update(exact=stat['exact'],miss=n-stat['exact']-stat['defer'],defer=stat['defer'],unverified=sum(unknown.values())-unknown['no_placement'])
            assert rec['exact']+rec['miss']+rec['unverified']==len(values)
            print(name,rec['provided'],rec['exact'],rec['miss'],rec['defer'],rec['unknown'],rec.get('issues',''),rec.get('output',''),flush=True)
            save(DATA/('capacity-'+name+'-rows.json'),detail)
            res[name]=rec
        return res
if __name__=='__main__':
    file=DATA/'capacity-results.json'
    data=read(file)if file.is_file()else {}
    for name in sys.argv[1:]:
        result=check(name)
        if result:
            data.update(result)
            save(file,data)
