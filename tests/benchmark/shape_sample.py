"""Use fixed upstream paths, not test outcomes. No private inputs."""
from pathlib import Path
from collections import Counter
import sys,json,re,hashlib
from urllib.parse import quote
import second_sample as select
import reading_gather as request
from second_sample import here,sha,read,save
baseline=here/'library'
dest=here/'supplement-sheets'
def seal():
    p=baseline/'selected.json'
    assert sha(p.read_bytes())=='edaf62ceb0f00ce10d3cc4feced8d1ea2f5781cd568a7bd5a196ace24e5d5e5f'
    earlier=read(p)
    select.collect.base=select.base=request.base=dest
    request.sources=dest/'raw'
    dest.mkdir(exist_ok=True)
    assert not dest.is_symlink()
    used=set(row['git'] for row in earlier['files'].values())
    for i in range(5):
        f=here/'copies'/('catalog-%d.json'%i)
        assert sha(f.read_bytes())==earlier['prior'][i]
        used.update(x['git'] for x in read(f)['inventory'])
    files={};total=0;counts={}
    for repo in (0,2,3,9):
        f=baseline/('catalog-%d.json'%repo)
        account=earlier['catalogs'][str(repo)]
        assert sha(f.read_bytes())==account['catalog']
        config=read(f)
        assert config['repo']==select.collect.authors[repo]==account['repo']
        assert config['revision']==account['commit']and re.fullmatch('[a-f0-9]{40}',config['revision'])
        available=[]
        for i,v in enumerate(config['inventory']):
            if v['git']in used:continue
            assert re.fullmatch('[a-f0-9]{40}',v['git'])
            available.append((i,v))
            used.add(v['git'])
        n=len(available)
        picked=range(n) if n<=10 else [(2*j+1)*n//20 for j in range(10)]
        counts[str(repo)]=[n,len(picked)]
        for j in picked:
            i,info=available[j]
            k='e%d0%d'%(len(files)//8,len(files)%8)
            nm=info['path'];sz=info['size']
            entry=dict(git=info['git'],size=sz,index=i,repo=repo)
            files[k]=entry
            if sz<200 or sz>24*2**20 or total+sz>225*2**20:
                entry['reason']='size';continue
            assert nm.lower().endswith('.pdf')and not nm.startswith('/') and all(y and y not in ('.','..')for y in nm.split('/'))and not any(ord(y)<32 or y=='\\' for y in nm)
            total+=sz
            entry['url']='https://raw.githubusercontent.com/'+config['repo']+'/'+config['revision']+'/'+quote(nm)
    record=dict(total=total,files=files,counts=counts,earlier=sha(p.read_bytes()),selector=sha(Path(__file__).read_bytes()),plan=sha((here/'reader-shapes.md').read_bytes()))
    save(dest/'selected.json',record)
    print('sample',len(files),counts,'MiB',round(total/2**20,1),sha((dest/'selected.json').read_bytes()),flush=True)
    return files
if __name__=='__main__':
    selected=seal()
    if 'fetch'in sys.argv:
        seen={}
        for key,item in selected.items():
            rec=dest/'raw'/key/'received.json'
            if not rec.is_file():save(rec,select.retrieve(key,item))
            g=seen[key]=read(rec)
            assert 'sha256' not in g or g['sha256']==sha((rec.parent/'read.pdf').read_bytes())
            print(key,g.get('reason','ok'),flush=True)
        save(dest/'received.json',dict(sample=sha((dest/'selected.json').read_bytes()),entries=seen))
        print('done',Counter(t.get('reason','ok')for t in seen.values()),flush=True)
