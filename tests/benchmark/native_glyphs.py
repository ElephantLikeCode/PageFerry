"""Cross-check controlled native geometry on the target text grid.
Use each object's named source ID, never match by geometry or by its
predicted text. Both old and new quadrilaterals are scored on the same
annotation-free target. Replies, notes and ink have no glyph target.
"""
from native_score import *
from grade import lines, points_in
textual={'Highlight','Underline','StrikeOut','Squiggly'}
def sample(cache,doc,p,row):
    if row['kind']not in textual or not row['pts'] or any(len(c)%8 or not c for c in row['pts']):return ()
    if p not in cache:cache[p]=lines(doc[p])
    rects=[fitz.Quad([tuple(c[k:k+2])for k in range(i,i+8,2)]).rect for c in row['pts']for i in range(0,len(c),8)]
    return tuple(tuple(x)for x in points_in(cache[p],rects))
def inspect(split):
    ledger=DATA/'native-ledger'/split
    strict=read(ledger/'tables.json')
    cases=read(ledger/'cases.json')
    stamps=read(ledger/'verified.json')
    out=DATA/'glyph-ledger'/split
    out.mkdir(parents=True,exist_ok=True)
    methods=sorted(strict)
    records=[];pre=defaultdict(Counter)
    for d,f,sigs in available(split):
        reg=read(d/'lock.json')
        assert sha(d/'lookup.json')==reg['map']
        seq=read(d/'lookup.json')
        with fitz.open(f[0]) as doc:before=bind(scan(doc),True)
        index={u['id']:u for u in before}
        assert len(index)==reg['n']
        unique={src:i for i,src in enumerate(seq)if src!=-1 and seq.count(src)==1}
        with fitz.open(f[1])as target:
            cache={};truth={};pred={}
            for tok,ref in index.items():
                if ref['page'] in unique and ref['kind']in textual:
                    truth[tok]=sample(cache,target,unique[ref['page']],ref)
            for name in methods:
                tag={'gamma_all':'gamma','gamma_plain':'gamma','maforn_plain':'maforn'}.get(name,name)
                file={'gamma_all':'suggested.pdf','gamma_plain':'visible.pdf'}.get(name,'raw.pdf')
                root=DATA/'outputs'/('gamma_observed'if tag=='gamma'else tag)/d.name
                seal=stamps[d.name+'/'+tag]
                assert sha(root/'run.json')==seal['run']
                if(tag,file)not in pred:
                    items=[]
                    if file in seal:
                        assert sha(root/file)==seal[file]
                        with fitz.open(root/file)as doc:items=bind(scan(doc),False)
                    pred[tag,file]=items
                items=pred[tag,file]
                failed=not cases[name][d.name]['ok']
                if name=='gamma_plain'and not failed:
                    flags={key(r['note']):r['status']for r in read(root/'flags.json')}
                    items=[r for r in items if r['id']and flags.get(r['id'])=='plain']
                if name=='maforn_plain':items=[r for r in items if not r['msg'].startswith('[FUZZY')]
                grades,_=assess(before,seq,items,failed)
                at={z['id']:z for z in items}
                for row in grades:
                    k=row['id'];ref=index[k];sent=at.get(k)
                    if row['truth']!='keep':continue
                    check=k in truth and bool(truth[k])
                    attempt=bool(row['attempt'])
                    match=False;loc=False
                    if row['n']==1 and row['page']:
                        loc=True
                        if check:
                            p=unique[ref['page']]
                            assert sent['page']==p
                            match=truth[k]==sample(cache,target,p,sent)
                    same_tag=bool(loc and row['kind_ok']and row['body']and row['author']and row['link_ok'])
                    visual=bool(match and same_tag) if check else bool(row['exact'])
                    pre[name].update(dict(n=1,exact=row['exact'],written=attempt,range=k in truth,verifiable=check,
                        rangedWrite=check and attempt,located=check and loc,verbatim=match,
                        same_format=check and match and same_tag,visual=visual,
                        recovered=visual and not row['exact'],lost=not visual and bool(row['exact'])))
                    records.append(dict(id=d.name+'/'+k,method=name,kind=row['kind'],subclass=row['subclass'],
                        exact=row['exact'],status=row['status'],attempt=int(attempt),page=int(loc),
                        check=int(check),range=int(k in truth),verbatim=int(match),fidelity=int(visual)))
        print(split,d.name,flush=True)
        fitz.TOOLS.store_shrink(90);gc.collect()
    for t,row in pre.items():
        a=strict[t]
        assert row['n']==a['unique'] and row['exact']==a['exact'] and row['written']==a['exact']+a['miss']
        assert row['visual']==row['exact']+row['recovered']-row['lost']
        print(t,*[row[k]for k in ['n','exact','verifiable','verbatim','visual','recovered','lost']])
    assert set(pre)==set(strict)
    save(out/'tables.json',dict(pre))
    with (out/'results.csv').open('w',encoding='utf8',newline='')as f:
        w=csv.DictWriter(f,fieldnames=list(records[0]),lineterminator='\n')
        w.writeheader();w.writerows(records)
    save(out/'links.json',dict(inputs=sha(ledger/'verified.json'),tables=sha(ledger/'tables.json'),script=sha(Path(__file__)),rows=len(records)))
if __name__=='__main__':inspect(sys.argv[1])
