"""Independent geometry, content, rendering and document-worker readback."""
from plate_packets import *
import print_score as edition
def pointset(mark):
    if mark.type[1]=='Line':return [tuple(t for xy in mark.vertices for t in xy)]
    if mark.type[1]=='Ink':return [tuple(t for xy in seg for t in xy)for seg in mark.vertices]
    return [tuple(mark.rect)]
def extra(doc,mark,p):
    if mark.type[1]!='FreeText':return None,None
    def value(key):return doc.xref_get_key(mark.xref,key)
    _,default=value('DA')
    font=re.findall(r'(?<![a-zA-Z0-9.])([0-9.]+)\s+Tf(?:\b|$)',default)
    t,line=value('CL');leader=None
    if t=='array':
        nums=[float(x)for x in re.findall(r'[-+]?(?:\d+\.?\d*|\.\d+)',line)]
        leader=tuple(v if not i%2 else p.rect.height-v for i,v in enumerate(nums))
    return float(font[0])if len(font)==1 else None,leader
def read_chart(path):
    marks=[];plain=[];shown=[]
    with fitz.open(path)as doc:
        for p in doc:
            assert not p.rotation
            for m in p.annots():
                if m.type[1]=='Popup':continue
                size,line=extra(doc,m,p)
                marks.append(dict(k=m.type[1],p=p.number,g=pointset(m),f=m.flags,
                    a=m.info.get('title',''),c=m.info.get('content',''),size=size,line=line))
            plain.append(p.get_pixmap(annots=False).digest)
            shown.append(p.get_pixmap(annots=True).digest)
    return marks,plain,shown
def project(m,s):
    i,j,z,x,y,_=s
    def move(q):return tuple(v*z+(y if k%2 else x)for k,v in enumerate(q))
    return dict(m,p=j,g=[move(r)for r in m['g']],size=m['size']*z if m['size']else None,
        line=move(m['line'])if m['line']else None)
def maximum(a,b):
    if not a or not b or len(a)!=len(b):return math.inf
    ds=[abs(m-n)for m,n in zip(a,b)]
    return max(ds)if all(map(math.isfinite,ds))else math.inf
def delta(a,b):
    if a['k']!=b['k']or a['p']!=b['p']or len(a['g'])!=len(b['g']):return math.inf
    return max(maximum(x,y)for x,y in zip(a['g'],b['g']))
def locate(expected,values,t):
    possible={i:[j for j,z in enumerate(values)if delta(y,z)<=t]for i,y in enumerate(expected)}
    claimed=Counter(j for q in possible.values()for j in q)
    return {i:q[0]for i,q in possible.items()if len(q)==1 and claimed[q[0]]==1}
def chart_rows(files,key,meta,scene,result):
    marks,_,source=read_chart(files[0])
    _,clean,_=read_chart(files[1])
    assert len(marks)==meta['n']==24
    expected=[project(q,slot)for slot in meta['slots']if slot[-1]for q in marks if q['p']==slot[0]]
    assert len(expected)==(24 if scene in ['clean','cover','added','reencode']else 8 if scene=='mixed'else 0)
    records,plain,shown=read_chart(result)if result else ([],[],[])
    got=locate(expected,records,.1)
    near=locate(expected,records,2.5)
    mixed={s[1]for s in meta['slots']if not s[-1]}
    c=Counter(n=len(marks),target=len(expected),at=len(got),near=len(near),exported=len(records),
         extra=len(records)-len(got),missing=len(expected)-len(got),otherPage=sum(m['p']in mixed for m in records),
         samePaper=int(bool(plain)and clean==plain),complete=0)
    by={};out=[]
    for i,q in enumerate(expected):
        kind=q['k']
        entry=by.setdefault(kind,Counter())
        entry['target']+=1
        entry['near']+=int(i in near)
        line=dict(kind=kind,at=int(i in got),complete=0,near=int(i in near))
        out.append(line)
        if i not in got:continue
        copy=records[got[i]];entry['at']+=1
        yes=all(q[k]==copy[k]for k in ('c','a','f'))
        line['complete']=int(yes)
        for field,name in [('c','body'),('a','name'),('f','flags')]:
            c[name]+=int(q[field]==copy[field])
        if q['size']is not None:
            c['sizes']+=1
            c['sizeOK']+=int(copy['size']is not None and abs(q['size']-copy['size'])<.02)
        if q['line']is not None:
            c['leaders']+=1
            c['leaderOK']+=int(maximum(q['line'],copy['line'])<=.1)
        c['complete']+=int(yes)
        entry['complete']+=int(yes)
    if scene=='cover':
        c['allPages']=len(source)
        c['identical']=sum(v==t for v,t in zip(source,shown[1:]))
    assert sum(x['complete']for x in out)==c['complete']
    return dict(counts=dict(c),kinds={k:dict(t)for k,t in by.items()},slots=out)
def notes(files,meta,result):
    a,b=files
    first=a.parent/'old-import.json'
    assert checksummed(first)==meta['reader']
    pdf=edition.extract(a);z=edition.official(first)
    assert len(pdf)==len(z)==len(edition.pairing(z,pdf))==96
    o=[];p=[];e={}
    if result:
        p=edition.extract(result)
        f=Path(str(result)+'.z.json')
        if not f.exists():
            with (result.parent/'read.log').open('ab')as log:
                args=['node','--max-old-space-size=2290','--import','./local/round05/zotero-module/scripts/pdfjs-setup.js',base/'zotero_io.mjs','check',result]
                r=subprocess.run(args,timeout=310,stdout=log,stderr=subprocess.STDOUT)
                if r.returncode:e['readerFailed']=True
        if f.exists():o=edition.official(f);e['readHash']=checksummed(f)
    return dict(pdf=edition.score(list(edition.approved('inset',pdf)),p,'pdf',set()),
                worker=edition.score(list(edition.approved('inset',z)),o,'z',set()),**e)
def evaluate(method):
    spec,jobs,fp=info()
    for code,data in sorted(jobs.items()):
        where=work/'exports'/method/code
        runfile=where/'run.json'
        dest=work/'verified'/method/(code+'.json')
        if not runfile.is_file():continue
        files=actual_files(code,data)
        attempt=load(runfile)
        assert attempt['inputs']==data['inputs']and attempt['method']==method and attempt['roster']==fp
        if dest.is_file():
            assert load(dest)['run']==attempt
            continue
        note=code.startswith('log-')
        row={'run':attempt}
        labels=('standard','zotero')if note and method in ('print','plate')else('raw',)
        if note:
            subprocess.run([sys.executable,base/'ramcheck.py','3700','28000'],check=True,stdout=subprocess.DEVNULL)
        for label in labels:
            status='empty' if attempt['ok'] else'failed'
            out=where/(label+'.pdf')
            if attempt['ok'] and label in attempt['output']:
                assert checksummed(out)==attempt['output'][label];status='ok'
            else:out=None
            fn=notes if note else chart_rows
            params=(files,data)if note else(files,code,data,spec['jobs'][code]['scene'])
            try:vals=fn(*params,out)
            except Exception as exc:
                if not out:raise
                status='read-failed'
                print(code,label,type(exc).__name__,flush=True)
                vals=fn(*params,None)
            row[label]=dict(status=status,**vals)
        pin(dest,row)
        c=row[labels[-1]];q=c['worker']['counts']if note else c['counts']
        print(method,code,c['status'],q['complete'],q['at'],q['exported'],flush=True)
def finish():
    design,jobs,fp=info()
    packets={}
    for method in systems:
        table={}
        for k,note in jobs.items():
            item=load(work/'verified'/method/(k+'.json'))
            attempt=item['run']
            assert attempt['method']==method and attempt['inputs']==note['inputs']and attempt['roster']==fp
            assert attempt==load(work/'exports'/method/k/'run.json')
            table[k]=item
        packets[method]=table
    print('complete',pin(work/'results.json',dict(design=design,roster=load(work/'roster.json'),results=packets)))
if __name__=='__main__':
    for arg in sys.argv[1:]:
        if arg=='finish':finish()
        else:
            assert arg in systems
            evaluate(arg)
