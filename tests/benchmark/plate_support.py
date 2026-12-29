"""What happens with the same *zero native record* sources when running
regular transfer utilities? Capability check only. No accuracy comparison.
"""
from underlay import freeze,base,dest,r,fixed,read,sha
import sys,fitz,time,subprocess,importlib.util
from collections import Counter
from urllib.error import HTTPError
from run import cli
from pen_run import client_call
tools=['maforn','cloner','fixed','gamma']
def native(doc):
    return sum(1 for i in range(len(doc))for _,label,_ in doc.page_annot_xrefs(i)if label not in [fitz.PDF_ANNOT_LINK,fitz.PDF_ANNOT_POPUP])
def pin():
    people=freeze()
    books={}
    assert sha((base/'arch.json').read_bytes())=='ade7d9885196057244ea9c4de07184190b1767b32b6541140f30293a4478d33c'
    for x in people:
        k=x['id']
        if int(k[2:])>=4:continue
        f=dest/k
        a,b=[read(f/(q+'.json'))for q in ('annotated','cited')]
        assert a['url'].startswith('https://raw.githubusercontent.com/'+x['repo']+'/'+x['ref']+'/')
        assert b['url'].startswith('https://arxiv.org/pdf/'+x['arxiv'].split('v')[0])
        assert not a['marks']
        pair=[f/'annotated.pdf',f/'cited.pdf']
        assert all(p.is_file()and not p.is_symlink()and p.resolve().is_relative_to(dest.resolve())for p in pair)
        assert [sha(p.read_bytes())for p in pair]==[a['sha256'],b['sha256']]
        with fitz.open(pair[0])as z:assert native(z)==0
        books[k]=[a['sha256'],b['sha256']]
    assert len(books)==8
    spec={n:sha((r/n).read_bytes())for n in ['plate_support.py','run.py','pen_run.py','gamma_control.py']}
    for key in ('gamma_local','gamma_review'):spec[key]=sha(open(importlib.util.find_spec(key).origin,'rb').read())
    fixed(base/'support/lock.json',dict(tools=tools,books=books,code=spec))
    return books
def run(tag):
    keys=pin()
    if tag=='register':return
    assert tag in tools
    client=None
    for idx,k in enumerate(keys):
        folder=base/'support'/tag/k
        folder.mkdir(parents=True,exist_ok=True)
        record=folder/'measured.json'
        if record.is_file():
            assert read(record)['inputs']==keys[k]
            continue
        if idx%2==0:
            subprocess.run([sys.executable,r/'ramcheck.py','3180','35000'],check=True,stdout=subprocess.DEVNULL)
        a=dest/k/'annotated.pdf';b=dest/k/'cited.pdf'
        assert [sha(p.read_bytes()) for p in (a,b)]==keys[k]
        data=dict(inputs=keys[k],tool=tag)
        with fitz.open(b)as q:
            data.update(target=len(q),prior=native(q))
        t=time.monotonic()
        try:
            if tag=='gamma':client=client_call([a,b],folder,client)
            else:cli(tag,[a,b],folder)
            data['run']='finished'
        except HTTPError as e:
            if e.code in [429,403]:raise
            data['run']='http'+str(e.code)
        except Exception as e:
            data['run']=type(e).__name__
        data['sec']=round(time.monotonic()-t,2)
        assert [sha(p.read_bytes())for p in [a,b]]==keys[k]
        file=folder/'raw.pdf'
        if file.is_file():
            try:
                with fitz.open(file)as q:data.update(new=native(q),after=len(q))
            except Exception:data['run']='invalid'
            data['product']=sha(file.read_bytes())
        fixed(record,data)
        print(tag,k,data['run'],data.get('new','-'),data['sec'],flush=True)
if __name__=='__main__':run(sys.argv[1])
