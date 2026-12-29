"""Type, geometry and relation audit of actual public PDF annotation objects."""
from native_pairs import *
from collections import Counter,defaultdict
import csv
def key(s):
    hits=set(re.findall('case-[0-9]{4}',s or ''))
    return hits.pop()if len(hits)==1 else''
def tone(a,b):
    return len(a['color'])==len(b['color'])and all(abs(u-v)<=.005 for u,v in zip(a['color'],b['color']))and abs(a['opacity']-b['opacity'])<=.005
def pixels(p):
    pix=p.get_pixmap(matrix=fitz.Matrix(.68,.68),annots=False)
    return pix.width,pix.height,digest(pix.samples)
def structure(orig,copy):
    ct=Counter()
    if len(copy)!=len(orig):ct['length']+=1
    for p,q in zip(orig,copy):
        if p.rect!=q.rect or p.cropbox!=q.cropbox or p.mediabox!=q.mediabox or p.rotation!=q.rotation:ct['boxes']+=1
        if base_text(p)!=base_text(q):ct['text']+=1
        if pixels(p)!=pixels(q):ct['surface']+=1
    return dict(ct)
def bind(all_,works):
    table={x['xref']:key(x['msg'])for x in all_}
    for a in all_:
        a['id']=key(a['msg'])
        a['relation']=table.get(a['parent'],'?' if a['parent']else'')
        a['className']='Group' if a['role']else 'Reply'if a['parent']else a['kind']
        if works:assert a['id']==a['msg'] and a['relation']!='?'
    return all_
def assess(inputs,seq,got,failed):
    rows=[];at=defaultdict(list)
    for ann in got:at[ann['id']].append(ann)
    tokens={x['id']for x in inputs}
    assert len(tokens)==len(inputs)
    extras=sum(len(a)for k,a in at.items()if k not in tokens)+sum(max(0,len(a)-1)for k,a in at.items()if k in tokens)
    children=defaultdict(set)
    index={}
    for a in inputs:
        token=a['id'];copies=[i for i,k in enumerate(seq)if k==a['page']]
        items=at.get(token,[]);label=['drop','keep','double'][len(copies)]
        role=a['className']
        row=dict(id=token,kind=a['kind'],subclass=role,truth=label,parent=a['relation'],n=len(items),
                 page=0,geometry=0,author=0,body=0,kind_ok=0,link_ok=0,color=0,flags=0,
                 exact=0,whole=0,attempt=int(bool(items)),status='failed'if failed else'missing')
        if a['relation']:children[a['relation']].add(token)
        if items:
            z=items[0]
            rel=z['relation']==a['relation']and z['role']==a['role']
            # A dangling IRT is not a preserved thread.
            if a['relation']:rel=rel and len(at[a['relation']])==1 and at[a['relation']][0]['page']==z['page']
            row.update(page=int(z['page']in copies),geometry=int(same(a['pts'],z['pts'])),
                kind_ok=int(z['kind']==a['kind']),author=int(a['author']==z['author']),body=int(z['msg']==a['msg']),
                link_ok=int(rel),color=int(tone(a,z)),flags=int(a['flags']==z['flags']))
            ok=row['page']and row['kind_ok']and row['body']and row['author']and rel
            exact=ok and (role=='Reply'or row['geometry'])
            if len(items)>1:status='duplicate'
            elif len(copies)!=1:status='placed_'+label
            elif not row['page']:status='wrong_page'
            elif not row['kind_ok']:status='type'
            elif role!='Reply'and not row['geometry']:status='geometry'
            elif not rel:status='link'
            elif not row['body']:status='body'
            elif not row['author']:status='author'
            else:status='exact'
            row.update(exact=int(status=='exact'),status=status)
            assert row['exact']==int(bool(exact)and len(copies)==1 and len(items)==1)
        rows.append(row);index[token]=row
    def complete(k,path):
        if k in path:return False
        return index[k]['exact']and all(complete(child,path|{k})for child in children[k])
    for r in rows:
        k=r['id']
        r['whole']=int(bool(complete(k,set())))
        r['children']=len(children[k])
        r['complete_link']=int(bool(r['parent']and index[r['parent']]['exact']and r['exact']))
    return rows,extras
def aggregate(rows):
    valid=[r for r in rows if r['truth']=='keep']
    invalid=[r for r in rows if r['truth']!='keep']
    pending=sum(r['status']=='failed'for r in invalid)
    ct=Counter(r['status']for r in valid)
    z=dict(n=len(rows),unique=len(valid),exact=ct['exact'],miss=sum(r['attempt']-r['exact']for r in valid),
        fail=ct['failed'],absent=ct['missing'],risk=sum(r['attempt']for r in invalid),failedUnsafe=pending,
        unsafe=Counter(r['truth']for r in invalid if r['attempt']),outcome=ct,attempted=sum(x['n']for x in rows),
        rightDuplicate=sum(r['page']and r['truth']=='double'for r in invalid),
        roots=sum(not r['parent']for r in valid),
        intact=sum(r['whole']and not r['parent']for r in valid),
        parents=sum(bool(r['children'])for r in valid),threads=sum(r['whole']and bool(r['children'])for r in valid),
        edges=sum(bool(r['parent'])for r in valid),bound=sum(r['complete_link']for r in valid),
        style=sum(bool(r['color']and r['exact'])for r in valid),
        flags=sum(bool(r['flags']and r['exact'])for r in valid),
        box=sum(bool(r['page']and r['geometry']and r['kind_ok']and r['n']==1)for r in valid))
    assert z['exact']+z['miss']+z['absent']+z['fail']==z['unique']
    return z
def score(split,names,partial=False):
    output=DATA/'native-ledger'
    output.mkdir(exist_ok=True)
    grouped=defaultdict(list);cases=defaultdict(dict);hashes={};n=0
    for d,f,sig in available(split):
        n+=1
        reg=read(d/'lock.json')
        assert sha(d/'lookup.json')==reg['map']
        seq=read(d/'lookup.json')
        with fitz.open(f[0])as src:inputs=bind(scan(src),True)
        assert len(inputs)==reg['n']
        with fitz.open(f[1])as plain:
            for name in names:
                source='gamma_observed'if name=='gamma'else name
                root=DATA/'outputs'/source/d.name
                if not(root/'run.json').exists():
                    if partial:continue
                    raise FileNotFoundError(name+'/'+d.name)
                run=read(root/'run.json')
                assert run['input_sha256']==sig
                for member,code in run.get('out',{}).items():assert sha(root/member)==code
                stamp=hashes[d.name+'/'+name]=dict(run=sha(root/'run.json'))
                if name.startswith('pf')and run['ok']and 'qa'in run:
                    app={'pf058':'release-test.html','pf059':'test59.html','pf060':'test60.html','pf061':'test61.html','pf062':'test62.html','pf063':'test63.html','pf065':'test65.html','pf066':'test66.html','pf068':'test68.html'}.get(name)
                    if app:assert sha(DATA/app)==run['qa']
                variants=[(name,'raw.pdf')]
                if name=='gamma':variants+=[('gamma_plain','visible.pdf'),('gamma_all','suggested.pdf')]
                for label,file in variants:
                    target=root/file;integrity={};written=False;got=[]
                    if run['ok']and target.is_file():
                        stamp[file]=sha(target)
                        with fitz.open(target)as doc:
                            written=True
                            integrity=structure(plain,doc)
                            got=bind(scan(doc),False)
                    def add(tag,items):
                        rows,extras=assess(inputs,seq,items,not run['ok'])
                        for r in rows:r.update(id=d.name+'/'+r['id'],pair=d.name,method=tag)
                        grouped[tag].extend(rows)
                        cases[tag][d.name]=dict(written=written,ok=run['ok'],extras=extras,objects=len(items),integrity=integrity,sec=round(run['sec'],2))
                    if label=='gamma_plain':
                        flags={key(x['note']):x['status']for x in read(root/'flags.json')}if run['ok']else{}
                        add('gamma_plain',[x for x in got if x['id']and flags.get(x['id'])=='plain'])
                    else:add(label,got)
                    if label=='maforn':
                        add('maforn_plain',[x for x in got if not x['msg'].startswith('[FUZZY')])
        print(split,d.name,'validated',flush=True)
        gc.collect();fitz.TOOLS.store_shrink(91)
    ids={k:q['n']for k,q in read(DATA/'open-review/clean-inputs.json').items()if q['split']==split}
    assert len(ids)==n
    table={}
    for name,rows in grouped.items():
        if partial and len(cases[name])!=n:continue
        assert len(cases[name])==n and len(rows)==sum(ids.values())and Counter(r['pair']for r in rows)==ids
        group=aggregate(rows);kind={c:aggregate([r for r in rows if r['subclass']==c])for c in set(r['subclass']for r in rows)}
        files=list(cases[name].values())
        group.update(byType=kind,unchanged=sum(v['written']and not v['integrity']for v in files),
            extra=sum(v['extras']for v in files),pdf=sum(v['written']for v in files),errors=sum(not v['ok']for v in files))
        table[name]=group
        print(name,*[group[k]for k in ['exact','miss','absent','fail','risk','box','threads','extra','unchanged','pdf']],flush=True)
    assert n in [19,17]
    if not table:return
    target=output/(split+('-partial'if partial else''))
    target.mkdir(exist_ok=True)
    for member,data in [('tables',table),('cases',cases),('verified',hashes)]:save(target/(member+'.json'),data)
    with (target/'results.csv').open('w',encoding='utf8',newline='')as fh:
        writer=csv.DictWriter(fh,fieldnames=list(next(iter(grouped.values()))[0]),lineterminator='\n')
        writer.writeheader()
        for m in sorted(table):writer.writerows(grouped[m])
if __name__=='__main__':score(sys.argv[1],sys.argv[2].split(','),'--partial'in sys.argv)
