"""Check untouched public PDFs on the exact same new cover controls.
Temporary outputs stay local. Only counts, hashes and error classes survive.
Optional Gamma only talks to the local offline test service. It retains
a guest copy of the already published PDFs, never a private document.
"""
import tempfile, gc, functools
from native_score import same, structure, scan
from run import *
from discussion import allowed, paths
from collections import Counter, defaultdict
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
HERE=Path(__file__).resolve().parent
versions={'pf058':'release-test.html','pf060':'test60.html'}
tools=(*versions,'cloner','fixed','cloner_guided','maforn','gamma')
root=DATA/'authentic'
root.mkdir(exist_ok=True)
def items():
    info=read(paths('attachments.json'))
    ledger=read(paths('clean-inputs.json'))
    for d,files,sigs in available('cleanfront'):
        meta=read(d/'lock.json')
        assert meta==ledger[d.name] and meta['input_sha256']==sigs
        name=meta['source']; src=info[name]
        assert re.fullmatch('rf[a-f0-9]{12}',name)and allowed(src['url'])and not src.get('duplicate')
        f=paths(name+'.pdf')
        assert f.is_file() and not f.is_symlink() and sha(f)==meta['origin']==src['sha']
        assert meta['map']==sha(d/'lookup.json')
        with fitz.open(f)as old,fitz.open(files[1])as new:
            assert len(new)==len(old)+1
            assert read(d/'lookup.json')==[-1]+list(range(len(old)))
            assert not any(list(p.annots()) for p in new)
        yield d.name, f,files[1],meta

def seal():
    req={'tools':list(tools),'software':{k:sha(DATA/v)for k,v in versions.items()},
         'code':{k:sha(HERE/k)for k in ['authentic.py','native_score.py','native_pairs.py','run.py','match.mjs']},
         'source':sha(paths('attachments.json')),'target':sha(paths('clean-inputs.json')),
         'inputs':{k:[m['origin'],m['input_sha256'][1]]for k,a,b,m in items()}}
    assert len(req['inputs'])==(17 if DATA.name=='reserve'else 19)
    assert req['software']['pf060']=='6c58b824de9beddabd1ba52faff32f20bf02a32c2d4e6299ae253e17603ee323'
    assert req['software']['pf058']=='54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2'
    f=root/'seal.json'
    if f.exists():assert req==read(f)
    else:
        assert not list(root.glob('*.json'))
        save(f,req)
    print('source control',sha(f),flush=True)
    return req

def best(left,right,weights):
    """Maximum weight assignment, allowing unmatched items (zero weight)."""
    m,n=len(left),len(right)
    if not m or not n:return []
    if m>n:
        return [(j,i)for i,j in best(right,left,{(j,i):v for (i,j),v in weights.items()})]
    u=[0]*(m+1);v=[0]*(n+1);owner=[0]*(n+1);previous=[0]*(n+1)
    for i in range(1,m+1):
        owner[0]=i
        j0=0
        seen=set(); slack=[10**10]*(n+1)
        while True:
            seen.add(j0);a=owner[j0];delta=10**10
            for j in range(1,n+1):
                if j in seen:continue
                cand=-weights.get((left[a-1],right[j-1]),0)-u[a]-v[j]
                if cand<slack[j]:slack[j]=cand;previous[j]=j0
                if slack[j]<delta:delta,j1=slack[j],j
            for j in range(n+1):
                if j in seen:
                    u[owner[j]]+=delta;v[j]-=delta
                else:slack[j]-=delta
            j0=j1
            if not owner[j0]:break
        while j0:
            j1=previous[j0];owner[j0]=owner[j1];j0=j1
    return [(left[a-1],right[j-1])for j,a in enumerate(owner)if j and a and weights.get((left[a-1],right[j-1]),0)>0]

def fmt(txt,mode):
    return txt if mode=='strict'else txt.replace('\r\n','\n').replace('\r','\n')
def role(row):
    return 'Group' if row['role'] else 'Reply' if row['parent'] else row['kind']
def match(old,new,mode,offset=1):
    # Match only real /IRT edges. Two visually identical comments may
    # have different reply subtrees, so choose the global optimum.
    members=[]
    for rows in (old,new):
        index={el['xref']:el for el in rows}
        assert len(index)==len(rows)
        children=defaultdict(list)
        for el in rows:children[el['parent']].append(el['xref'])
        members.append((index,children))
    (source,ls),(dest,rs)=members
    @functools.lru_cache(None)
    def visit(a,b):
        left,right=defaultdict(list),defaultdict(list)
        for i in ls.get(a,[]):
            el=source[i];left[el['page']+offset,el['kind'],role(el)].append(i)
        for i in rs.get(b,[]):
            el=dest[i];right[el['page'],el['kind'],role(el)].append(i)
        out=[]
        for k,block in left.items():
            if k not in right:continue
            score={};paths={}
            for i in block:
                x=source[i]
                for j in right[k]:
                    y=dest[j]
                    if role(x)!='Reply'and not same(x['pts'],y['pts']):continue
                    if mode!='geometry'and any(fmt(x[key],mode)!=fmt(y[key],mode)for key in ['msg','author']):continue
                    hit=((i,j),)+visit(i,j)
                    paths[i,j]=hit;score[i,j]=len(hit)
            for edge in best(block,right[k],score):out.extend(paths[edge])
        return tuple(out)
    result=visit(0,0)
    assert len(result)==len({i for i,j in result})==len({j for i,j in result})
    return [source[i]for i,j in result]

def execute(tag,files,dst):
    a,b=files
    if tag in versions:
        pack=DATA/versions[tag]
        proc=subprocess.run(['node',HERE/'match.mjs',pack,a,b,dst],capture_output=True,timeout=360)
        if proc.returncode:raise RuntimeError('offline runner')
    elif tag=='cloner_guided':
        with fitz.open(a)as src:
            length=len(src)
        text=','.join(f'{j+1}-{j+1}->{j+2}-{j+2}'for j in range(length))
        args=[sys.executable,'-c','from pdf_cloner.cli import main; main()','transfer',a,b,'--ranges',text,
              '--categories','annotations','--merge','annotations=replace','-o',dst/'raw.pdf']
        proc=subprocess.run(args,capture_output=True,cwd=dst,env=environment(),timeout=360)
        if proc.returncode:raise RuntimeError('guided')
    elif tag=='gamma':
        # Only official public archive inputs from items(), local loopback.
        import gamma_local
        from gamma_review import Client
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        gamma_local.dest=dst
        try:Client().replace('raw',a,b)
        except AssertionError:
            # A separate body integrity check is performed unconditionally.
            if not (dst/'raw.pdf').exists():raise
    elif tag in ('cloner','fixed','maforn'):cli(tag,files,dst)
    else:raise ValueError('unknown')
    return dst/'raw.pdf'

def evaluate(tag):
    out=root/(tag+'.json')
    records=read(out)if out.exists()else{}
    for key,a,b,m in items():
        if key in records:continue
        data=dict(n=m['n'],written=False,error='',retried=0,provided=0,strict=0,lf=0,geometry=0,byType={},integrity=None)
        with fitz.open(a)as doc:
            before=scan(doc)
            assert len(before)==m['n']==len(match(before,before,'strict',0))
        start=time.monotonic()
        for trial in range(2):
            with tempfile.TemporaryDirectory(prefix='mz',dir=root)as tmp:
                dst=Path(tmp)
                try:res=execute(tag,[a,b],dst)
                except HTTPError as ex:
                    if ex.code in (409,507)and not trial:
                        data['retried']=ex.code
                        time.sleep(3)
                        continue
                    if ex.code==429:raise RuntimeError('pause local Gamma')
                    data['error']='http-'+str(ex.code)
                    break
                except (RuntimeError,AssertionError,subprocess.TimeoutExpired)as ex:
                    data['error']=type(ex).__name__
                    break
                if not res.is_file():break
                with fitz.open(res)as result,fitz.open(b)as target:
                    after=scan(result)
                    data.update(written=True,provided=len(after),integrity=structure(target,result),sha=sha(res))
                    for mode in ('strict','lf','geometry'):
                        matches=match(before,after,mode)
                        data[mode]=len(matches)
                        if mode=='strict':data['byType']=dict(Counter(role(x)for x in matches))
                    assert data['strict']<=data['lf']<=data['geometry']<=min(data['n'],len(after))
                break
        assert [sha(a),sha(b)]==[m['origin'],m['input_sha256'][1]]
        data['seconds']=round(time.monotonic()-start,2)
        records[key]=data;save(out,records)
        print(key,tag,data['error']or 'ok',data['provided'],data['strict'],data['lf'],data['geometry'],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(91)
    return records

def report(plan):
    dest=root/'results.json';result={}
    for name in tools:
        records=read(root/(name+'.json'))
        assert set(records)==set(plan['inputs'])
        count=Counter()
        row=dict(cases=records,books=len(records),files=sum(bool(x['written'])for x in records.values()),
                 failures=sum(bool(x['error'])for x in records.values()),
                 changed=sum(bool(x['integrity'])for x in records.values()))
        for k in ['n','provided','strict','lf','geometry']:row[k]=sum(x[k]for x in records.values())
        for x in records.values():count.update(x['byType'])
        row.update(byType=dict(count))
        print(name,*[row[k]for k in ['books','files','failures','changed','n','provided','strict','lf','geometry']])
        result[name]=row
    save(dest,result)
if __name__=='__main__':
    p=seal()
    for tag in sys.argv[1:]:
        if tag=='--report':report(p)
        else:assert tag in tools;evaluate(tag)
