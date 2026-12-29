"""Read only reviewer-designated sentence locations, never reviewer identities.
Archive and article IDs pin the sample. Do not distribute articles or reviews.
"""
from pathlib import Path
from collections import Counter
import json,hashlib,csv,io,zipfile,re,os,sys
ROOT=Path(os.environ.get('PF_FIRST','local/round05')).resolve()
BOOK=ROOT/'references'
SOURCE='https://github.com/UKPLab/f1000rd'
COMMIT='77555d5c138bd770ccd9048b94cc3b2b0637b0be'
ZIP='13a7a3ef261219b9f4a0c72d1892aad1d4b6c6f4f4a1bd4ceff612a4185fe1f6'
BASE=Path(__file__).parent
def digest(s):return hashlib.sha256(s).hexdigest()
def pin(f):return digest(f.read_bytes())
def rd(f):return json.loads(f.read_bytes())
def store(f,v):
    data=json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(',',':')).encode()
    if f.exists():assert f.read_bytes()==data
    else:f.write_bytes(data)
def content():
    f=BOOK/'f1000.zip'
    assert pin(f)==ZIP
    return zipfile.ZipFile(f)
def subdir():return 'f1000rd-'+COMMIT+'/data/'
def article(z,pid,v):return json.loads(z.read(subdir()+'itg/'+pid+'/v'+str(v)+'.json'))
def quotes():
    with content()as z:
        rev={k.split('/')[-2]for k in z.namelist()if k.startswith(subdir()+'itg/')and k.endswith('/v2.json')}
        layer=list(csv.DictReader(io.TextIOWrapper(z.open(subdir()+'simple/exp_links.csv'),encoding='utf-8',newline='')))
        out={}
        for row in layer:
            pid=row['paper_id']
            if row['type']!='quote'or pid not in rev:continue
            assert re.fullmatch(r'[0-9]{1,2}-[0-9]{1,6}',pid)
            key=row['paper_sentence_id']
            assert out.setdefault(pid,{}).setdefault(key,row['paper_text'])==row['paper_text']
        assert len(out)==67 and len(rev)==122
        return out
def register():
    BOOK.mkdir(exist_ok=True,parents=True)
    with content()as z:
        selected=quotes()
        records={}
        lic=Counter()
        for k,pid in enumerate(sorted(selected)):
            hashes=[];dois=[];licenses=[]
            for v in [1,2]:
                rec=article(z,pid,v)
                license=rec['meta']['license']
                if not re.fullmatch('https?://creativecommons.org/licenses/by/(?:3.0|4.0)/(?:igo/)?',license):raise ValueError('nonpublic')
                lic[license]+=1
                licenses.append(license)
                doi=rec['meta']['doi']
                assert re.fullmatch(r'10\.\d{3,8}/[a-zA-Z0-9./_\-]+',doi)
                dois.append(doi)
                hashes.append(digest(z.read(subdir()+'itg/'+pid+'/v'+str(v)+'.json')))
            ids=sorted(selected[pid])
            records['ar%02d'%k]=dict(id=pid,sha256=hashes,doi=dois,license=licenses,n=len(ids),
                pointers=digest(json.dumps(ids,sort_keys=True).encode()))
    memo=BOOK/'order.json'
    store(memo,dict(archive=ZIP,commit=COMMIT,papers=records,setup=pin(Path(__file__)),
                    plan=pin(BASE/'reference-plan.md')))
    print('registered',len(records),sum(o['n']for o in records.values()),'sentences',pin(memo),flush=True)
    return records
if __name__=='__main__':register()
