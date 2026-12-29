"""Compare the characters recovered from the geometry behind every panel.
Leave the single-model panel decisions and the actual target ledger untouched.
This is an additional diagnostic. Equal text alone doesn't verify position."""
import os,sys,json,gc,csv,unicodedata,collections,subprocess
from pathlib import Path
import acl_fetch as catalog
from acl_fetch import sha,read,pin,here
root=catalog.base=Path(os.environ['PF_LAB']).resolve()
assert root.parent==here and root.name in ['world-reprints','world-supplement','world-follow']
from gold import at,lines,fitz
import grade
assert grade.DATA==root
def codes(old,new):
    if not old or not new:return 'blank'
    if old==new:return 'literal'
    if ''.join(old.split())==''.join(new.split()):return 'spacing'
    def normal(text):
        return ''.join(unicodedata.normalize('NFC',text).split())
    if normal(old)==normal(new):return 'nfc'
    return 'unequal'
def run():
    home=root/'sight'
    plans=read(home/'plan.json');choices=read(home/'decisions.json')
    assert choices['plan']==sha(home/'plan.json')and plans['ledger']==sha(root/'public/ledger.json')
    assert read(root/'public/ledger.json')['data']==sha(root/'public/positions.csv')
    spec=dict(script=sha(Path(__file__)),labels=sha(home/'decisions.json'),ledger=plans['ledger'])
    places={}
    book=read(root/'registration.json')
    for k,v in sorted(book['books'].items()):
        subprocess.run([sys.executable,here/'ramcheck.py','3380','22000'],check=True,stdout=subprocess.DEVNULL)
        path=root/'pairs'/k
        assert sha(path/'lock.json')==v
        ref=read(path/'lock.json')
        assert [sha(path/f)for f in ['old.pdf','new.pdf']]==ref['input_sha256']
        assert ref['gold']==sha(path/'truth.json')
        targets=read(path/'truth.json')
        saved=read(home/'coords'/(k+'.json'))
        assert saved['token']==choices['plan']
        with fitz.open(path/'old.pdf')as a,fitz.open(path/'new.pdf')as b:
            aa={};bb={}
            for key,point in saved['regions'].items():
                tag,name,index=key.split('/')
                assert tag==k and key in choices['flags']and key not in places
                ref=targets[name];i=ref['source']
                if i not in aa:aa[i]=lines(a[i])
                origin=at(aa[i],ref['before'])
                if not point:
                    assert index=='multiple'
                    value='multiple'
                else:
                    j,pts=point
                    assert index==grade.fp(j,pts)
                    if pts==[[1000000,0]]:value='spans'
                    elif not pts or j<0 or j>=len(b):value='blank'
                    else:
                        if j not in bb:bb[j]=lines(b[j])
                        value=codes(origin,at(bb[j],pts))
                places[key]=value
            del aa,bb
        gc.collect();fitz.TOOLS.store_shrink(90)
    assert set(places)==set(plans['order'])
    detail=collections.defaultdict(collections.Counter)
    with (root/'public/positions.csv').open(encoding='utf-8')as f:
        for row in csv.DictReader(f):
            if row['kind']!='unknown'or not row['prediction']:continue
            key=row['id']+'/'+row['prediction']
            detail[row['method']][(choices['flags'][key],places[key])]+=1
    print(root.name,len(places),pin(home/'characters.json',dict(**spec,codes=places)))
    for k in ('pfguard','gamma_plain','zotero','hypothesis'):print(k,dict(detail[k]),flush=True)
if __name__=='__main__':run()
