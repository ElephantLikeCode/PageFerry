"""Type- and geometry-preserving fixtures from the public reviews.
Local comparison only. Files are NOT redacted or safe to share.
"""
from native_inventory import eligible,paths
from run import *
from collections import defaultdict
from fetch import order
import math,random,gc
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
COORDS={'Highlight':'QuadPoints','Underline':'QuadPoints','StrikeOut':'QuadPoints','Squiggly':'QuadPoints',
        'Line':'L','Polygon':'Vertices','PolyLine':'Vertices','Ink':'InkList'}
def rectangle(doc,a):
    tp,s=doc.xref_get_key(a.xref,'Rect')
    if tp=='xref':s=doc.xref_object(int(s.split()[0]),compressed=True)
    v=[float(x)for x in re.findall(r'[-+]?(?:\d+(?:\.\d*)?|\.\d+)',s)]
    if len(v)==4 and all(math.isfinite(x)for x in v):return [min(v[0],v[2]),min(v[1],v[3]),max(v[0],v[2]),max(v[1],v[3])]
    return []
def geometry(doc,a):
    tp=a.type[1]
    if tp in COORDS:
        try:
            v=a.vertices
            if tp=='Ink':return [[c for pt in stroke for c in pt]for stroke in v]
            if v:return [[c for pt in v for c in pt]]
        except Exception:return []
    bb=rectangle(doc,a)
    return [bb]if bb else []
def same(v,q,eps=.08):
    return bool(v)and len(v)==len(q)and all(len(x)==len(y)and all(abs(a-b)<=eps for a,b in zip(x,y))for x,y in zip(v,q))
def scan(doc):
    d=[]
    for p in doc:
        for a in p.annots():
            try:c=a.colors['stroke']or[]
            except Exception:c=[]
            d.append(dict(xref=a.xref,page=p.number,role=doc.xref_get_key(a.xref,'RT')[1]=='/Group',
                    parent=a.irt_xref or 0,kind=a.type[1],pts=geometry(doc,a),
                    msg=a.info.get('content',''),author=a.info.get('title',''),
                    color=c,opacity=a.opacity if a.opacity>=0 else 1,flags=a.flags))
    return d
def token(i):
    return 'case-%04d'%(i+1)
def remove_field(src,xref,key):
    pdf=fitz._as_pdf_document(src)
    obj=fitz.mupdf.pdf_load_object(pdf,xref)
    fitz.mupdf.pdf_dict_dels(obj,key)
    assert key not in src.xref_get_keys(xref)
def neutralize(src):
    before=scan(src);mapping={z['xref']:token(i)for i,z in enumerate(before)}
    assert len(before)==len(mapping)
    for k,name in mapping.items():
        for key,val in [('T','Reader'),('Contents',name),('NM','paper-'+name)]:
            src.xref_set_key(k,key,fitz.get_pdf_str(val))
        for key in ('RC','Subj','AA','A'):
            if key in src.xref_get_keys(k):remove_field(src,k,key)
    data=src.tobytes(deflate=True,garbage=3,no_new_id=True)
    with fitz.open(stream=data,filetype='pdf')as proof:
        after=scan(proof)
        keys={x['xref']:x['msg']for x in after}
        assert len(before)==len(after)
        for i,(a,b)in enumerate(zip(before,after)):
            assert token(i)==b['msg']and b['author']=='Reader'
            assert not set(proof.xref_get_keys(b['xref']))&{'RC','Subj','AA','A'}
            assert all(a[k]==b[k]for k in ['kind','role','page','flags'])
            assert mapping.get(a['parent'])==keys.get(b['parent'])
            assert same(a['pts'],b['pts'],.005)
    return data
def base_text(p):
    visible=p.get_displaylist(annots=False)
    layer=visible.get_textpage()
    return (layer if hasattr(layer,"extractText")else fitz.TextPage(layer)).extractText()
def verify_source(a,b):
    tests=[a.read_contents()==b.read_contents(),a.rect==b.rect,a.cropbox==b.cropbox,
           a.rotation==b.rotation,base_text(a)==base_text(b)]
    assert all(tests),(a.number,b.number,tests)
def stage(uid,file,key,index,flavor):
    name='mzC'+flavor+index
    folder=DATA/'pairs'/name
    folder.mkdir(exist_ok=True)
    split='cleanfront'if flavor=='F'else'cleandup'
    with fitz.open(file)as raw:
        seq=list(range(len(raw)))
        if flavor=='D':
            draw=random.Random(int(order('open-review-20261227/'+uid),16))
            seq=[p for p in seq for _ in range(draw.randrange(3))]
            draw.shuffle(seq)
        seq=[-1]+seq
        with fitz.open()as new:
            new.new_page(width=520,height=715).insert_text((32,55),'Page correspondence control')
            for j,p in enumerate(seq[1:],1):
                new.insert_pdf(raw,from_page=p,to_page=p,annots=False,widgets=False,links=False,final=j==len(seq)-1)
            target=new.tobytes(garbage=3,deflate=True,no_new_id=True)
        active=scan(raw)
        old=neutralize(raw)
    with fitz.open(stream=target,filetype='pdf')as book,fitz.open(stream=old,filetype='pdf')as src:
        assert not any(list(p.annots())for p in book)
        assert len(seq)==len(book)
        for j,k in enumerate(seq):
            if k>=0:
                a,b=src[k],book[j]
                verify_source(a,b)
    records=dict(group='mozilla',personal=False,source=uid,origin=key,split=split,n=len(active),
                 strata=dict(Counter(x['kind']+('/group'if x['role']else'/reply'if x['parent']else'')for x in active)),
                 control=dict(Counter(['drop','keep','double'][seq.count(x['page'])]for x in active)),
                 input_sha256=[digest(old),digest(target)])
    if (folder/'lock.json').exists():
        assert read(folder/'lookup.json')==seq
        records.update(map=sha(folder/'lookup.json'))
        assert read(folder/'lock.json')==records
        assert records['input_sha256']==[sha(folder/n)for n in ('old.pdf','new.pdf')]
    else:
        (folder/'old.pdf').write_bytes(old)
        (folder/'new.pdf').write_bytes(target)
        save(folder/'lookup.json',seq)
        records.update(map=sha(folder/'lookup.json'))
        save(folder/'lock.json',records)
    return records
def build():
    result={};total=Counter()
    for i,(uid,m,file)in enumerate(eligible()):
        for flavor in 'FD':
            name='mzC'+flavor+('%02d'%i)
            result[name]=row=stage(uid,file,m['sha'],'%02d'%i,flavor)
            assert row['n']==sum(m['objects'].values())+m['replies']
            unclean=DATA/'pairs'/('mzN'+name[3:])
            original=read(unclean/'lock.json')
            assert {k:v for k,v in row.items()if k not in ('input_sha256','split')}=={k:v for k,v in original.items()if k not in ('input_sha256','split')}
            assert row['input_sha256'][1]==original['input_sha256'][1]
            with fitz.open(unclean/'old.pdf')as left,fitz.open(DATA/'pairs'/name/'old.pdf')as right:
                assert len(left)==len(right)
                assert scan(left)==scan(right)
                assert all(x.read_contents()==y.read_contents()for x,y in zip(left,right))
            total.update({flavor+'-'+k:v for k,v in row['control'].items()})
        print(i,row['n'],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(92)
    print(len(result),total,flush=True)
    ledger=paths('clean-inputs.json')
    if ledger.exists():assert result==read(ledger)
    else:save(ledger,result)
if __name__=='__main__':build()
