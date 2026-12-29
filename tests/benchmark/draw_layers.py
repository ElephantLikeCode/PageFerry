"""Offline, synthetic-only appearance controls for the drawing experiment.
Checks whole pages and the annotation layer at multiple scales. Separate
signals from the same file are not independent transfers.
"""
from pathlib import Path
from collections import Counter
import fitz, pypdfium2 as pdfium, numpy as np, sys, json, hashlib
def mu(p,i,scale,ann):
    with (fitz.open(stream=p,filetype='pdf') if isinstance(p,bytes)else fitz.open(p))as d:
        f=d[i].get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False,annots=ann)
        return np.frombuffer(f.samples,np.uint8).reshape(f.height,f.width,-1)
def viewer(p,i,scale,ann):
    with pdfium.PdfDocument(p)as d:
        page=d[i]
        bmp=page.render(scale=scale,draw_annots=ann)
        try:return bmp.to_numpy().copy()
        finally:bmp.close();page.close()
def count(a,b):
    assert a.shape==b.shape
    return int((a!=b).any(axis=2).sum())
def remove(path,orig):
    # A hidden annotation can still select a different transparency pipeline
    # in MuPDF. Inspect both hide and remove, retaining the former signal.
    # Annots is detached only in memory. No ancillary file is written.
    with fitz.open(path)as d,fitz.open(orig)as target:
        assert len(d)==len(target)
        for pp,b in zip(d,target):
            assert pp.read_contents()==b.read_contents()and pp.rect==b.rect
            d.xref_set_key(pp.xref,'Annots','null')
        raw=d.tobytes(garbage=2)
        # FreeText can be extracted as additional words by this viewer.
        with fitz.open(stream=raw,filetype='pdf')as without:
            for x,y in zip(without,target):
                assert x.read_contents()==y.read_contents()and x.rect==y.rect
                assert x.get_text('words')==y.get_text('words')
        return raw
def guard(path,cases):
    res=[]
    for case in cases:
        if not case['wanted']:continue
        key=case['name']
        p,q,r=[path/(key+'-'+s+'.pdf')for s in ('before','target','result')]
        with fitz.open(p)as a,fitz.open(r)as b:
            left,right=a[0],b[1]
            old=list(left.annots());new=list(right.annots())
            assert len(new)==1 and len(old)==(2 if key=='split-page'else 1)
            x,y=old[0],new[0]
            assert x.type[1]==y.type[1]and x.flags==y.flags and max(abs(c-d)for c,d in zip(x.rect,y.rect))<.0001
            for v in ['content','title']:assert x.info[v]==y.info[v]
            assert 'AAPL:AKExtras' not in b.xref_get_keys(y.xref)and 'RC' not in b.xref_get_keys(y.xref)
        stripped=remove(r,q)
        for label,render in [('MuPDF',mu),('PDFium',viewer)]:
            for scale in (1,1.5,3):
                a=render(p,0,scale,True)
                b=render(r,1,scale,True)
                bg=render(q,1,scale,False)
                changed=count(bg,render(stripped,1,scale,False))
                hidden=render(r,1,scale,False)
                hide=count(bg,hidden)
                peak=int(np.abs(hidden.astype('int16')-bg).max())
                del hidden
                excluded=np.zeros(a.shape[:2],bool)
                if key=='split-page':
                    # Unrelated cropped drawing deliberately remains on original.
                    # Only remove its own box from the appearance comparison.
                    excluded[int(555*scale):int(612*scale),:int(100*scale)]=True
                wrong=int(((a!=b).any(axis=2)&~excluded).sum())
                veto=int(((b!=bg).any(axis=2)&excluded).sum())
                fromink=int(((a!=bg).any(axis=2)&~excluded).sum())
                toink=count(b,bg)
                res.append(dict(name=key,viewer=label,dpi=scale*72,original=fromink,written=toink,outputDelta=wrong,backgroundDelta=changed,hiddenDelta=hide,peak=peak,blockedInk=veto))
                del a,b,bg
                if wrong or veto or changed or not fromink or not toink:print(res[-1],flush=True)
    print('render checks',Counter(r['viewer'] for r in res),'same',sum(r['outputDelta']==0 and r['original']>0 for r in res),'changed background',sum(r['backgroundDelta'] for r in res),'exposed marks',sum(r['blockedInk'] for r in res))
    print("viewer hide-only",[(key,max(x['peak'] for x in res if x['viewer']==key),sum(bool(x['hiddenDelta']) for x in res if x['viewer']==key))for key in ('MuPDF','PDFium')])
    value=(json.dumps(res,sort_keys=True,separators=(',',':'))+'\n').encode()
    out=path/'detached.json'
    if not out.exists():out.write_bytes(value)
    assert out.read_bytes()==value
    assert all(r['original']and r['written']and not r['backgroundDelta']and not r['blockedInk'] for r in res)
if __name__=='__main__':
    p=Path(sys.argv[1]);guard(p,json.loads((p/'controls.json').read_bytes()))
