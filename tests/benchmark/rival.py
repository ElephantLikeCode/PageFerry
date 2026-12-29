"""Independent supplemental check against the comparator's own
semantic location oracle. 'Broken' is a disputed low-confidence label."""
from fetch import *
from gold import *
from run import LAB
editions={'1706.03762':(1,5),'1810.04805':(1,2),'1301.3781':(1,3)}
dest=DATA/'rival'
def file(k,v):
    assert k in editions and v in ('v1','v2','v3','v5')
    return dest/(k+v+'.pdf')
def fetch_selected():
    dest.mkdir(exist_ok=True,parents=True)
    data=editions
    stamps=dest/'visits.ndjson'
    last=dest/'end'
    previous=[json.loads(l)for l in stamps.read_text('utf8').splitlines()]if stamps.exists()else[]
    if any(r.get('error')in (429,403)and time.time()-r['time']<3600 for r in previous):raise SystemExit('rate limit recorded')
    failures=0
    for i,k in enumerate(data):
        for v in ['v'+str(i)for i in data[k]]:
            p=file(k,v)
            src='https://export.arxiv.org/pdf/'+k+v
            valid=next((r for r in previous if r['url']==src),None)
            if valid:
                if 'error'in valid:break
                assert p.is_file()and digest(p.read_bytes())==valid['sha256']
                continue
            if last.is_file():time.sleep(max(0,16+float(last.read_text())-time.time()))
            row=dict(index=i,url=src,time=time.time())
            try:
                req=urllib.request.Request(src,headers={'User-Agent':'PageFerryResearch/0.5 (small edition-alignment replication)'})
                with urllib.request.urlopen(req,timeout=45)as res:
                    assert urllib.parse.urlsplit(res.geturl()).hostname in ('export.arxiv.org','arxiv.org')
                    b=res.read(24_000_001)
                if len(b)>24_000_000 or not b.startswith(b'%PDF') or b'%%EOF' not in b[-8192:]:raise ValueError('unexpected PDF')
                row.update(sha256=digest(b),size=len(b))
                p.write_bytes(b)
                failures=0
            except urllib.error.HTTPError as e:row.update(error=e.code)
            except Exception as e:row.update(error=type(e).__name__)
            finally:
                last.write_text(str(time.time()))
                with stamps.open('a',encoding='utf8')as out:out.write(json.dumps(row)+'\n')
            print(i,v or 'latest',row.get('size')or row.get('error'),flush=True)
            if 'error'in row:
                failures+=1
                if row['error']in(403,429,'URLError')or failures>=3:raise SystemExit('stopped on errors')
                break

def quad(v):
    assert len(v)==8
    return fitz.Quad([tuple(v[j:j+2])for j in range(0,8,2)])
def source(k):
    folder=LAB/'src/pdfanno/benchmarks/baselines'
    f,=folder.glob("gt_semantic_*"+k+".json")
    return f
def build():
    for ix,(k,vs)in enumerate(editions.items()):
        g=source(k)
        data=read(g)
        assert len(data['labels'])==[39,14,15][ix]
        fs=[file(k,'v'+str(i))for i in vs]
        if not all(p.is_file()for p in fs):continue
        folder=pairs/('pa'+k.split('.')[0])
        if (folder/'lock.json').is_file():continue
        folder.mkdir(parents=True,exist_ok=True)
        with fitz.open(fs[0])as a,fitz.open(fs[1])as b:
            if any(list(p.annots())for t in (a,b)for p in t):
                raise ValueError('initial annotations present')
            truth={};status=Counter()
            for n,y in enumerate(data['labels']):
                key='case-%04d'%(n+1)
                j=y['v1_page'];p=a[j]
                oldq=quad(y['v1_quad'])
                text=lines(p);start=points_in(text,[oldq.rect])
                status['source_match']+=int(compact(at(text,start))==compact(y['selected_text']))
                assert start
                m=p.add_highlight_annot([oldq])
                m.set_info(title='Reader',content=key)
                a.xref_set_key(m.xref,'NM',fitz.get_pdf_str('review-'+key))
                m.update()
                kind=y['gt_status'];t=y['gt_page']if kind!='broken'else None
                if t is not None:
                    page=lines(b[t])
                    final=points_in(page,[quad(y['gt_quad']).rect])
                    assert final
                    literal=compact(at(text,start))==compact(at(page,final))
                    status['literal']+=int(literal)
                else:final=[];literal=False
                truth[key]=dict(source=j,page=t,before=start,after=final,kind=kind,literal=literal,lines=[1,int(bool(final))])
            (folder/'old.pdf').write_bytes(a.tobytes(garbage=3,deflate=True,no_new_id=True))
            (folder/'new.pdf').write_bytes(fs[1].read_bytes())
            with fitz.open(folder/'old.pdf')as u:
                seen=set()
                for p in u:
                    line=lines(p)
                    for z in p.annots():
                        name=z.info['content']
                        assert points_in(line,rects(z))==truth[name]['before']
                        seen.add(name)
                assert len(seen)==len(truth)
            dump(folder/'truth.json',truth)
            meta=dict(n=len(truth),strata=dict(Counter(v['kind']for v in truth.values())),oracle=sha(g),edition=k,versions=list(vs),
                group='edition',personal=False,split='competitor',original=[sha(f)for f in fs],pages=[len(a),len(b)],
                validation=dict(status),gold=sha(folder/'truth.json'),input_sha256=[sha(folder/f)for f in ('old.pdf','new.pdf')])
            dump(folder/'lock.json',meta)
            print(k,len(a),len(b),meta['strata'],dict(status),flush=True)
if __name__=='__main__':
    if '--fetch'in sys.argv:fetch_selected()
    build()
