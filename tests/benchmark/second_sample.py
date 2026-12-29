"""Select public papers by catalog order. Never send a local document."""
from second_lists import collect,here,base
from reading_gather import download
from urllib.parse import quote
from urllib.error import URLError,HTTPError
from collections import Counter
import hashlib,re,time,sys,socket
read=collect.read
save=collect.save
sha=collect.sha
def sample():
    assert sha((here/'second-library.md').read_bytes())=='54bb812526413cca49bb608fef86efff69f0783e2cff040e50f48eb364d89456'
    occupied=set()
    prior=[]
    for i in range(5):
        f=here/'copies'/f'catalog-{i}.json'
        occupied.update(o['git']for o in read(f)['inventory'])
        prior.append(sha(f.read_bytes()))
    rows={};coverage={}
    total=0
    for i,author in enumerate(collect.authors):
        p=base/f'catalog-{i}.json'
        if not p.is_file():
            coverage[str(i)]=dict(repo=author,missing=True)
            continue
        c=read(p);items=c['inventory']
        assert c['repo']==author and re.fullmatch('[0-9a-f]{40}',c['revision'])
        n=len(items)
        assert n==[440,55,31,18,20,0,10,1,5,9][i]
        pick=list(range(n))if n<=8 else [(2*x+1)*n//16 for x in range(8)]
        coverage[str(i)]=dict(repo=author,n=n,pick=pick,commit=c['revision'],catalog=sha(p.read_bytes()))
        for j,x in enumerate(pick):
            row=items[x];name=row['path'];size=row['size'];git=row['git']
            assert re.fullmatch('[0-9a-f]{40}',git)
            key='e%d%02d'%(i,j)
            one=dict(size=size,git=git,index=x)
            rows[key]=one
            if git in occupied:
                one['reason']='repeated'
                continue
            occupied.add(git)
            if size<200 or size>24*2**20 or total+size>480*2**20:
                one['reason']='size'
                continue
            if not name.lower().endswith('.pdf')or name.startswith('/')or not all(s and s not in ('.','..') for s in name.split('/'))or any(ord(s)<32 or s=='\\' for s in name):
                one['reason']='path'
                continue
            total+=size
            one['url']='https://raw.githubusercontent.com/'+author+'/'+c['revision']+'/'+quote(name)
    result=dict(plan=sha((here/'second-library.md').read_bytes()),selector=sha((here/'second_sample.py').read_bytes()),
        catalogs=coverage,prior=prior,files=rows,reserved=total)
    save(base/'selected.json',result)
    print('catalogs',[(i,q.get('n',-1))for i,q in coverage.items()],'MiB',round(total/2**20,1),flush=True)
    print('sample',len(rows),Counter(q.get('reason','eligible')for q in rows.values()),sha((base/'selected.json').read_bytes()),flush=True)
    return rows
def retrieve(key,one):
    if 'reason'in one:return dict(reason=one['reason'])
    path=base/'raw'/key/'read.pdf'
    for attempt in range(3):
        try:
            data=download(one['url'],path,'raw.githubusercontent.com',1.55)
            if len(data)!=one['size']or len(data)>24*2**20:return dict(reason='size3')
            if hashlib.sha1(('blob %d'%len(data)).encode()+b'\0'+data).hexdigest()!=one['git']:return dict(reason='identity')
            save(path,data)
            return dict(sha256=sha(data))
        except HTTPError as exc:
            if exc.code in (403,429):
                print('remote pause',exc.code,exc.headers.get('Retry-After'),flush=True)
                sys.exit(7)
            if exc.code<500 or attempt==2:return dict(reason='http'+str(exc.code))
        except (URLError,TimeoutError,socket.timeout)as exc:
            if isinstance(exc,URLError) and isinstance(exc.reason,socket.gaierror):raise
            if attempt==2:return dict(reason='network')
        except ValueError:return dict(reason='notpdf')
        time.sleep(3.5*(attempt+1))
def run():
    files=sample()
    if 'fetch'not in sys.argv:return
    receipts={}
    for k,z in sorted(files.items()):
        item=base/'raw'/k/'received.json'
        if not item.exists():save(item,retrieve(k,z))
        q=read(item)
        if 'sha256'in q:assert sha((item.parent/'read.pdf').read_bytes())==q['sha256']
        receipts[k]=q
        print('public',k,q.get('reason','ok'),flush=True)
    save(base/'received.json',dict(sample=sha((base/'selected.json').read_bytes()),entries=receipts))
    print('finished',Counter(v.get('reason','ok')for v in receipts.values()))
if __name__=='__main__':run()
