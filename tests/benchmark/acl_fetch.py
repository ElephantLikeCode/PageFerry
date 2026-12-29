"""Bounded retrieval of individual open revisions. The catalogue was
extracted from the public ACL Anthology collection XML via GitHub.
Use --xml with a local checkout to check it again offline. Use --fetch
explicitly for ACL PDF downloads. This script never uploads a file.
"""
from pathlib import Path
import sys,json,hashlib,zlib,urllib.request,urllib.error,time,re,os
here=Path(__file__).resolve().parent
base=here/'proceedings'
def sha(b):
    return hashlib.sha256(b if isinstance(b,bytes)else b.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_bytes())
def dump(obj):return (json.dumps(obj,separators=(',',':'),sort_keys=True,ensure_ascii=True)+'\n').encode()
def pin(f,obj):
    assert f.resolve().is_relative_to(base.resolve())and not f.is_symlink()
    b=obj if isinstance(obj,bytes)else dump(obj)
    f.parent.mkdir(exist_ok=True,parents=True)
    if not f.exists():
        with f.open('xb')as h:h.write(b)
    assert f.read_bytes()==b
    return sha(b)
def confirm(path,entry):
    import xml.etree.ElementTree as etree
    raw=path.read_bytes()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==entry['blob']
    volume=next(v for v in etree.fromstring(raw).findall('volume') if v.get('id')==entry['volume'])
    pool=[]
    for paper in volume.findall('paper'):
        n=int(paper.get('id'))
        if not n or paper.find('retraction')is not None or paper.find('withdrawal')is not None:continue
        v={int(t.get('id')):t.get('hash')for t in paper.findall('revision')}
        if v.get(1)and v.get(2)and v[1]!=v[2]:pool.append([n,v[1],v[2]])
    assert sorted(pool)==sorted(entry['rows'])
def select():
    src=read(here/'acl-catalog.json')
    assert src['commit']=='e338cafdb85b80593a280a03b1a7ad5ba6a8764d'
    assert not base.is_symlink()and base.resolve()==base
    choice={};counts={}
    for i,name in enumerate(['2024.acl','2024.emnlp','2025.acl','2025.emnlp']):
        entry=src['catalog'][name]
        if '--xml'in sys.argv:confirm(Path(sys.argv[sys.argv.index('--xml')+1])/'data/xml'/(name+'.xml'),entry)
        group=entry['volume'];assert group==('long'if name.endswith('.acl')else'main')
        full=sorted(entry['rows']);n=counts[name]=len(full)
        assert n==len({r[0]for r in full})and n>=8
        for idx in range(8):
            num,a,b=full[(idx*2+1)*n//16]
            assert 0<num<10000 and a!=b and re.fullmatch('[0-9a-f]{16}',a+b)
            choice['ac'+str(10*i+idx).zfill(2)]=dict(article=name+'-'+group+'.'+str(num),checks=[a,b])
    lock=dict(choices=choice,counts=counts,sources={k:sha(here/k)for k in ('acl_fetch.py','acl-study.md','acl-catalog.json')})
    print('sample',len(choice),pin(base/'selection.json',lock),flush=True)
    return choice
class NoForward(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
def crc(data):return '%08x'%(zlib.crc32(data)&0xffffffff)
def retrieve():
    chosen=select()
    state=base/'download'
    get=urllib.request.build_opener(NoForward)
    entries={};total=0;limit=330000000
    stamp=base/'spacing.txt'
    block=base/'pause.json'
    if block.exists():raise RuntimeError('Check host availability, acquisition stopped after refusal')
    for k,meta in chosen.items():
        pair=entries[k]=[]
        for i,want in enumerate(meta['checks'],1):
            url='https://aclanthology.org/'+meta['article']+'v'+str(i)+'.pdf'
            path=state/k/('v'+str(i)+'.pdf')
            record=path.with_suffix('.json')
            if record.exists():
                event=read(record)
                assert event['url']==url
            else:
                event={'url':url}
                if total>=limit:event['status']='total'
                else:
                    if stamp.exists():time.sleep(max(0,13+float(stamp.read_text())-time.time()))
                    try:
                        req=urllib.request.Request(url,headers={'User-Agent':'PageFerry/0.9.9 (offline comparison, ACL article versions)'})
                        with get.open(req,timeout=55)as res:
                            assert res.status==200 and res.geturl()==url
                            data=res.read(24000001)
                        n=len(data)
                        if n>24000000 or n+total>limit:event['status']='size'
                        elif b'%PDF-'not in data[:100]or b'%%EOF'not in data[-8192:]:event['status']='format'
                        elif crc(data)!=want:event.update(status='crc',got=crc(data))
                        else:event.update(status='ok',size=n,sha256=pin(path,data))
                    except urllib.error.HTTPError as e:
                        if e.code not in (404,410):
                            pin(block,dict(code=e.code,source=k,index=i,wait=e.headers.get('Retry-After')))
                            raise
                        event['status']='http'+str(e.code)
                    finally:
                        stamp.write_text(str(time.time()))
                pin(record,event)
            pair.append(event)
            print(k,i,event['status'],event.get('size',0),flush=True)
            if event['status']!='ok':break
            assert path.resolve()==path and sha(path)==event['sha256']and crc(path.read_bytes())==want
            total+=event['size']
        if len(entries)>=3 and all(entries[u][-1]['status']in('format','crc','http404')for u in list(entries)[-3:]):
            raise RuntimeError('Check publication links')
    print('downloaded',total,pin(base/'received.json',dict(cohort=sha(base/'selection.json'),entries=entries)))
if __name__=='__main__':
    if '--fetch'in sys.argv:retrieve()
    else:select()
