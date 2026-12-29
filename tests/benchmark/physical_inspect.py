"""Post hoc readback for the entire synthetic page control grid.
An in-memory strip distinguishes real page changes from renderer effects.
"""
import os,sys
if os.name=='nt':
    import ctypes
    lib=ctypes.windll.kernel32
    lib.SetErrorMode(lib.GetErrorMode()|2)
import pypdfium2 as pdfium
import numpy as np
from physical_controls import *
def compare(p,q):
    # Same MuPDF scene, with /Annots either present but disabled at
    # render time, or entirely removed from temporary in-memory copies.
    def paint(doc):
        return [np.frombuffer(p.get_pixmap(matrix=fitz.Matrix(1.375,1.375),annots=False).samples,np.uint8)for p in doc]
    def difference(x,y):
        assert len(x)==len(y)
        v=[abs(a.astype('int16')-b)for a,b in zip(x,y)]
        return [sum(int(np.count_nonzero(z)) for z in v),int(max(z.max()for z in v))]
    def clean(doc):
        for page in doc:doc.xref_set_key(page.xref,'Annots','null')
        with fitz.open(stream=doc.tobytes(no_new_id=True),filetype='pdf')as other:return paint(other)
    def second(path):
        values=[]
        with pdfium.PdfDocument(str(path))as doc:
            for k in range(len(doc)):
                pg=doc[k]
                try:
                    pic=pg.render(scale=1.375,draw_annots=False)
                    try:values.append(pic.to_numpy().copy().reshape(-1))
                    finally:pic.close()
                finally:pg.close()
        return values
    with fitz.open(p)as left,fitz.open(q)as right:
        first=difference(paint(left),paint(right))
        pages=len(right)
        bare=difference(clean(left),clean(right))
    view=difference(second(p),second(q))
    return dict(count=pages,direct=first,remove=bare,pdfium=view)
def metadata(path):
    with fitz.open(path)as doc:
        result={}
        for p in doc:
            for a in p.annots():
                result[a.xref]=(a.type[1],a.info['title'],a.info['content'],a.flags,a.irt_xref)
        out={}
        for k,(typ,name,body,flags,parent)in result.items():
            link=result[parent][:3]if parent in result else 'orphan'if parent else None
            out[typ,name,body,link]=flags
        assert len(out)==len(result)
        return out
def audit(folder):
    source=folder/'checked.json'
    assert digest(source.read_bytes())=='38d2f758c03c1888dd3a8ded3907493d83dc7cb09b5c266767d9be44d11f928f'
    check=read(source)
    arms=read(folder/'conditions.json')['pairs']
    results={}
    for t,b in check['outputs'].items():
        rows=results[t]={}
        for k,v in b['rows'].items():
            if not v['pdf']:continue
            p=folder/'input'/(k+'-target.pdf')
            q=folder/t/(k+'.pdf')
            a=folder/'input'/(k+'-before.pdf')
            assert digest(q.read_bytes())==v['pdf']and [digest(z.read_bytes())for z in (a,p)]==arms[k]['source']
            z=compare(p,q)
            assert (z['direct'][0]==0)==v['check']['layers']
            want={**metadata(a),**metadata(p)};actual=metadata(q)
            z['metadata']=set(want)==set(actual)
            z['flags']=sorted([w,actual[j]]for j,w in want.items()if j in actual and w!=actual[j])
            rows[k]=z
            if z['flags']or not z['metadata']or z['remove'][0]or z['pdfium'][0]:print(t,k,z['flags'],z['metadata'],z['remove'],z['pdfium'],flush=True)
        print(t,len(rows),Counter((z['direct'][1],z['remove'][1],z['pdfium'][1])for z in rows.values()),flush=True)
    print(put(folder/'paint.json',dict(results=results,reader=str(pdfium.version.PYPDFIUM_INFO),script=digest(Path(__file__).read_bytes()),source=digest(source.read_bytes()))))
if __name__=='__main__':audit(Path(sys.argv[1]))
