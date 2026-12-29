"""Count pairs after two decoders; no annotation text in the evidence."""
from print_compare import *
from collections import Counter,defaultdict
from math import isfinite
def bbox(pts):
    return [min(pts[0::2]),min(pts[1::2]),max(pts[0::2]),max(pts[1::2])]
def extract(file):
    notes=[]
    with fitz.open(file)as doc:
        for p in doc:
            assert not p.rotation
            def to_pdf(v):
                r=fitz.Point(*v)*~p.transformation_matrix
                return [r.x,r.y]
            for a in p.annots()or[]:
                typ=a.type[1]
                kind={'Text':'note','FreeText':'text','Square':'image'}.get(typ,typ.lower())
                make=lambda points:[q for tup in points for q in to_pdf(tup)]
                if kind in ('highlight','underline','strikeout','squiggly')and a.vertices:
                    coords=[bbox(make(a.vertices[k:k+4]))for k in range(0,len(a.vertices),4)]
                elif kind=='ink'and a.vertices:
                    coords=[make(v)for v in a.vertices]
                else:
                    rect=doc.xref_get_key(a.xref,'Rect')[1]
                    try:coords=[list(map(float,rect.strip('[] ').split()))];assert len(coords[0])==4
                    except Exception:coords=[bbox(make([a.rect.tl,a.rect.br]))]
                t,special=doc.xref_get_key(a.xref,'Zotero:AuthorName')
                plain=a.info.get('title','')
                notes.append(dict(k=kind,p=p.number,v=coords,a=plain,c=a.info.get('content',''),
                    author=special if t=='string'else plain,has=t=='string'))
    return notes
def official(path):
    reg=load(path);out=[]
    for row in reg['items']:
        where=row['position']
        out.append(dict(k=row['type'],p=where['pageIndex'],v=where['paths'if row['type']=='ink'else'rects'],
            a=row.get('authorName',''),t=row.get('tags',[]),c=row.get('comment',''),id=row.get('id',''),
            q=row.get('text',''),color=row.get('color','')))
    return out
def geometry(a,b):
    if a['p']!=b['p']or a['k']!=b['k']or len(a['v'])!=len(b['v']):return False
    def same(u,v):
        return len(u)==len(v)and len(u)>0 and all(isfinite(m)and isfinite(n)and abs(m-n)<=2.5 for m,n in zip(u,v))
    if a['k']=='note':
        x,y=a['v'][0],b['v'][0]
        def mid(z):return [(z[0]+z[2])*.5,(z[1]+z[3])*.5]
        return same(mid(x),mid(y))or same([x[0],x[3]],[y[0],y[3]])
    return all(same(u,v)for u,v in zip(sorted(a['v']),sorted(b['v'])))
def pairing(x,y):
    possible=defaultdict(list);back=Counter()
    for i,a in enumerate(x):
        for j,b in enumerate(y):
            if geometry(a,b):possible[i].append(j);back[j]+=1
    return {i:v[0]for i,v in possible.items()if len(v)==1 and back[v[0]]==1}
def approved(book,sequence):
    for a in sequence:
        b=a.copy();p=a['p']
        if book=='evidence'and p%3!=2:continue
        b['p']=(12-p if book=='reverse'else p//3*2+2 if book=='evidence'else p+1)
        if book=='inset':b['v']=[[x*5/6+(45 if i%2==0 else 69)for i,x in enumerate(path)]for path in a['v']]
        yield b
def score(truth,result,kind,duplicated):
    common=pairing(truth,result)
    c=Counter(n=len(truth),exported=len(result),at=len(common),extra=len(result)-len(common),
        missing=len(truth)-len(common),repeat=sum(b['p']in duplicated for b in result),complete=0,
        withName=0,sameName=0,withNote=0,sameNote=0,fields=0)
    by=defaultdict(Counter)
    for i,x in enumerate(truth):
        q=by[x['k']];q.update(n=1)
        c['withName']+=int(bool(x['a']));c['withNote']+=int(bool(x['c']))
        if kind=='z':
            c['withTags']+=int(bool(x['t']));c['withQuote']+=int(bool(x['q']))
            c['withKey']+=int(bool(x['id']));c['withColor']+=int(bool(x['color']))
        if i not in common:continue
        q['at']+=1;y=result[common[i]]
        ok=True
        for field,prefix in [('a','Name'),('c','Note')]:
            value,after=x[field],y[field]
            if value and value==after:c['same'+prefix]+=1
            elif value!=after:
                affix='Changed' if value and after else 'Lost'if value else'Added'
                c[prefix.lower()+affix]+=1;ok=False
        if kind=='z':
            for field,prefix in [('t','Tags'),('q','Quote'),('id','Key'),('color','Color')]:
                if x[field]and x[field]==y[field]:c['same'+prefix]+=1
                if x[field]!=y[field]:
                    c[prefix.lower()+'Different']+=1
                    if field=='t':ok=False
            c['fields']+=int(ok)
            if x['q']and x['q']!=y['q']:ok=False
        else:c['fields']+=int(ok)
        c['complete']+=int(ok);q['complete']+=int(ok)
    return dict(counts=dict(c),byType={k:dict(v)for k,v in by.items()})
def source(book,r):
    a,b=[stage/r[tag]for tag in ('source','target')]
    assert [checksummed(p)for p in (a,b)]==r['inputs']
    library=stage/(r['source']+'.z.json')
    assert checksummed(library)==r['reader']
    x=extract(a);z=official(library);links=pairing(z,x)
    assert len(x)==r['n']and len(z)==r['imported']
    if len(links)!=len(z):
        print('ambiguous original crosswalk',book,len(z),len(links),[(i,q['k'],q['p'])for i,q in enumerate(z)if i not in links],flush=True)
        raise ValueError('author crosswalk')
    for i,q in enumerate(z):
        old=x[links[i]]
        if old['has']:assert old['author']==q['a']
        q['a']=old['author']
    expected=list(approved(book,x));known=list(approved(book,z))
    assert len(expected)==r['auto']
    return expected,known,{1,3,5,7,9,10,11,12}if book=='evidence'else set()
def paints(x,y,book):
    out=Counter()
    with fitz.open(x)as old,fitz.open(y)as new:
        for p in range(len(old)):
            if book=='evidence'and p%3!=2 or book=='inset':continue
            q=(12-p if book=='reverse'else p//3*2+2 if book=='evidence'else p+1)
            a,b=old[p],new[q]
            out.update(pages=1)
            for flag,term in [(False,'plain'),(True,'all')]:
                before=a.get_pixmap(annots=flag);after=b.get_pixmap(annots=flag)
                out[term]+=int(before.width==after.width and before.height==after.height and before.digest==after.digest)
    return dict(out)
def verify(root,mode,key,r,runbook,reference):
    item=load(runbook/'run.json')
    assert item['study']==lock and item['mode']==mode and item['inputs']==r['inputs']
    result={'attempt':item,'copies':{}}
    truth,z,dup=reference
    for method in families[mode]:
        ok=item['success']and not item.get('browser',{}).get(method+'Failure')
        path=runbook/((method if mode in ('reader','edition','print')else'raw')+'.pdf')
        d=result['copies'][method]=dict(state='empty'if ok else'failed',paint={})
        present=method in item['output']
        records=[];annots=[]
        if present:
            assert ok and path.exists()and item['output'][method]==checksummed(path)
            d.update(state='ok',pdf=checksummed(path))
            try:
                records=extract(path)
                d['paint']=paints(stage/r['source'],path,key)
            except Exception as e:d['parse']=type(e).__name__
            try:
                export=Path(str(path)+'.z.json')
                if not export.exists():
                    with (runbook/(method+'-import.log')).open('ab')as log:
                        subprocess.run(['node','--max-old-space-size=2440','--import','./local/round05/zotero-module/scripts/pdfjs-setup.js',base/'zotero_io.mjs','check',path],timeout=360,check=True,stdout=log,stderr=subprocess.STDOUT)
                annots=official(export)
                d['imported']=checksummed(export)
            except Exception as e:d['readerError']=type(e).__name__
        d['pdfSlots']=score(truth,records,'pdf',dup)
        d['readSlots']=score(z,annots,'z',dup)
    return result
def finish(mode):
    for key,r in sorted(jobs.items()):
        folder=root/'out'/mode/key
        dest=root/'evaluated'/mode/(key+'.json')
        if dest.is_file():
            prior=load(dest)
            assert prior['attempt']==load(folder/'run.json')
            continue
        inp=source(key,r)
        subprocess.run([sys.executable,base/'ramcheck.py','3540','26500'],check=True,stdout=subprocess.DEVNULL)
        report=verify(root,mode,key,r,folder,inp)
        pin(dest,report)
        print(mode,key,{k:[v['state'],v['pdfSlots']['counts']['at'],v['readSlots']['counts']['at'],v['readSlots']['counts']['complete']]for k,v in report['copies'].items()},flush=True)
def bundle():
    proofs={mode:{key:load(root/'evaluated'/mode/(key+'.json'))for key in jobs}for mode in families}
    print('sealed results',pin(root/'results.json',dict(study=lock,reader=checksummed(base/'print_score.py'),scores=proofs)))
if __name__=='__main__':
    plan,lock,jobs=release()
    for arg in sys.argv[1:]:
        if arg=='source':
            for name,item in jobs.items():print(name,tuple(map(len,source(name,item))),flush=True)
        elif arg=='finish':bundle()
        else:finish(arg)
