"""Repair only duplicate Page references in the artificial PSF controls.
Gold, ordering and all old pages must stay as registered. Work under a
sibling directory; the original receipts remain immutable. Before running
any engine certify the exact per-page text boxes, page dimensions, rotation,
and a 48 dpi RGB comparison over every output page of every book.
"""
from run import *
import gc,manual_fetch as writer
from manual_fetch import record,pin
src=HERE/'python-manuals'
assert DATA==HERE/'python-chapters' and DATA.parent==Path(os.environ['PF_FIRST']).resolve()
writer.root=DATA
def images(page):
    return page.get_pixmap(matrix=fitz.Matrix(2/3,2/3),annots=False).digest
def equal(a,b,i):
    p,q=a[i],b[i]
    assert p.mediabox==q.mediabox and p.cropbox==q.cropbox and p.rotation==q.rotation
    assert p.get_text('words',sort=False)==q.get_text('words',sort=False)
    assert p.read_contents()==q.read_contents()
    assert not list(q.annots()) and not q.get_links()
    assert images(p)==images(q),(i,'render')
def trial(k,orig,base):
    old=src/'pairs'/k
    d=DATA/'pairs'/k
    lock=read(old/'lock.json')
    assert sha(old/'lock.json')==orig['lock'] and lock['personal']is False and lock['group']=='edition'
    assert lock['gold']==sha(old/'truth.json')
    assert [sha(old/v)for v in ('old.pdf','new.pdf')]==lock['input_sha256']
    assert orig['series']=='sections'and orig['n']==lock['n']
    f=DATA/'proofs'/(k+'.json')
    if f.is_file():
        s=read(f)
        assert s['registry']==orig['lock']and s['after']==sha(d/'lock.json')
        assert [sha(d/v)for v in ('old.pdf','new.pdf')]==read(d/'lock.json')['input_sha256']
        return s
    subprocess.run([sys.executable,HERE/'ramcheck.py','3700' if orig['longest'] else '3200','11000'],stdout=subprocess.DEVNULL,check=True)
    r,t=base['remove'],base['twice']
    n=orig['start']
    runs=[(0,r[0]),(r[1],n),(t[0],t[1])]
    order=[i for lo,hi in runs for i in range(lo,hi)]
    def refs(pdf):return [pdf.page_xref(i)for i in range(len(pdf))]
    with fitz.open(old/'new.pdf')as a:
        assert len(a)==len(order)==orig['end']
        v=refs(a)
        assert len(v)-len(set(v))==t[1]-t[0]
        assert all(v[order.index(x)]==v[i] for i,x in enumerate(order))
        with fitz.open()as b,fitz.open(old/'old.pdf')as c:
            assert len(c)==n
            for lo,hi in runs:
                if lo<hi:b.insert_pdf(c,from_page=lo,to_page=hi-1,links=False,annots=False,widgets=False)
            b.set_metadata({})
            blank=b.tobytes(garbage=2,deflate=True,no_new_id=True)
        with fitz.open(stream=blank,filetype='pdf')as b:
            assert len(b)==len(a) and len(set(refs(b)))==len(b)
            for i in range(len(a)):
                equal(a,b,i)
                if i%40==0:fitz.TOOLS.store_shrink(85)
    pin(d/'new.pdf',blank)
    for file in ['old.pdf','truth.json']:pin(d/file,(old/file).read_bytes())
    lock['input_sha256'][1]=sha(d/'new.pdf')
    record(d/'lock.json',lock)
    z=dict(registry=orig['lock'],after=sha(d/'lock.json'),before_pdf=sha(old/'new.pdf'),after_pdf=sha(d/'new.pdf'),
        source=sha(d/'old.pdf'),truth=lock['gold'],pixels=len(order),words=len(order),distinct=len(order),
        repeated=t[1]-t[0],removed=r[1]-r[0],dpi=48)
    record(f,z)
    print(k,len(order),z['repeated'],flush=True)
    return z
def prepare():
    proof=sha(src/'registration.json')
    assert proof=='c6b75dc659a197de76d65fc1b0f6153620af878d2bc9d05eaf9e70f6a61029a5'
    criteria=read(src/'criteria.json');series=read(src/'inputs.json')
    assert sha(src/'inputs.json')==read(src/'registration.json')['inputs']
    assert series['plan']==sha(src/'criteria.json')
    plan=dict(protocol=sha(Path(__file__)),parent=proof,volumes={})
    books={}
    for k,z in sorted(series['titles'].items(),key=lambda e:(e[1]['longest'],e[0])):
        if z['series']!='sections':continue
        test=trial(k,z,criteria['controls'][z['code']])
        plan['volumes'][k]=test
        books[k]={**z,'lock':test['after']}
        fitz.TOOLS.store_shrink(90);gc.collect()
    assert len(books)==18 and sum(z['n']for z in books.values())==2913
    assert sum(z['repeated']for z in plan['volumes'].values())==144
    record(DATA/'criteria.json',plan)
    record(DATA/'inputs.json',dict(plan=sha(DATA/'criteria.json'),titles=books))
    print('ready',len(books),sum(z['end']for z in books.values()),sha(DATA/'inputs.json'),flush=True)
if __name__=='__main__':prepare()
