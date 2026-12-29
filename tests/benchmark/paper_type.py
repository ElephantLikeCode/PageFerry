"""After-scoring label audit. Counts only. Re-read all public paper references
before partitioning on their stored literal-vs-revised flag."""
from reasons274 import rows
from gold import *
import hashlib,gc
HERE=Path(__file__).resolve().parent
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def common(x,y):
    n=0
    for a,b in zip(x,y):
        if a!=b:break
        n+=1
    return n
def part(text,pts):
    value=compact(at(text,pts));i,j=pts[0];u,v=pts[-1]
    l=''.join(el[0]for t in range(max(0,i-6),i+1)for el in (text[t][1][:j]if t==i else text[t][1]))
    r=''.join(el[0]for t in range(u,min(u+7,len(text)))for el in (text[t][1][v+1:]if t==u else text[t][1]))
    seq=''.join(el[0]for el in text[i-1][1]) if i else ''
    flex=''.join(compact(text[h][1][k][0])for h,k in pts if not(k==len(text[h][1])-1 and compact(text[h][1][k][0])=='-'))
    return value,compact(l),compact(r),compact(seq),flex
def check(name,tag):
    root=HERE/name
    links={v[0]['id']:v for v in rows(name,tag)}
    meta={};counts=Counter();ctx=defaultdict(Counter);errors=Counter();verified=0
    for d in sorted((root/'pairs').glob('ar*')):
        if not(d/'truth.json').is_file():continue
        truth=read(d/'truth.json')
        if not truth:continue
        lock=read(d/'lock.json')
        assert hashfile(d/'truth.json')==lock['gold']
        assert [hashfile(d/(k+'.pdf'))for k in ('old','new')]==lock['input_sha256']
        with fitz.open(d/'old.pdf')as a,fitz.open(d/'new.pdf')as b:
            x={};y={}
            flags={}
            for k,r in truth.items():
                i,j=r['source'],r['page'];assert i is not None and j is not None
                if i not in x:x[i]=lines(a[i])
                if j not in y:y[j]=lines(b[j])
                u,l,h,o,flat=part(x[i],r['before']);v,t,g,p,step=part(y[j],r['after'])
                assert r['literal']==(u==v)
                code='literal'if u==v else 'hyphen'if flat==step else 'altered'
                flags[k]=[r['kind'],code]
                counts[code,r['kind']]+=1
                verified+=1
                case=d.name+'/'+k
                if case not in links:continue
                row,top,item=links[case]
                if row['result']!='defer':continue
                reason=item['reason']or'-'
                if code=='hyphen':errors[(reason,top['result'])]+=1
                m,n=common(l[::-1],t[::-1]),common(h,g)
                if code!='literal' or reason not in ('scope','many','weak','surrounding'):continue
                z=ctx[reason];z['all']+=1
                if min(m,n)>=18:z['18']+=1
                if min(m,n)>=44:z['44']+=1
                if m>=len(o)and n>=18:z['previous']+=1
                if o==p:z['identical']+=1
                if len(u)>=14:z['long']+=1
                if len(u)>=14 and min(m,n)>=18:z['strong']+=1
                if min(m,n)<18 and o!=p:z['local change']+=1
        meta[d.name]=dict(receipt=hashfile(d/'lock.json'),truth=lock['gold'],labels=flags)
        gc.collect();fitz.TOOLS.store_shrink(80)
    print(name,len(meta),verified,dict(counts),flush=True)
    print({k:dict(v)for k,v in ctx.items()},flush=True)
    print(dict(errors),flush=True)
    return meta
if __name__=='__main__':
    result=dict(program=hashfile(Path(__file__)),gold=hashfile(HERE/'gold.py'),sets={})
    for name,tag in [('horizon','pf098'),('field48','pf094'),('extension','pf083')]:
        result['sets'][name]=check(name,tag)
    out=HERE/'companion'/'types.json'
    out.parent.mkdir(exist_ok=True)
    blob=(json.dumps(result,ensure_ascii=True,separators=(',',':'),sort_keys=True)+'\n').encode()
    if not out.exists():out.write_bytes(blob)
    assert out.read_bytes()==blob
    print(hashfile(out))
