"""Second renderer for apparent changes in page thumbnails (no annotations).
Hash rendered pixels after stripping row padding, not the PDF bytes.
Reports the number of affected pages, pixel fraction and maximum error
including a fresh-open same-file control. No screenshots are written.
"""
from run import *
import pypdfium2 as pdfium
import numpy as np
import gc
from collections import defaultdict
from importlib.metadata import version
from native_score import base_text
def paint(doc,i):
    p=doc[i];bmp=None
    try:
        bmp=p.render(scale=1.25,draw_annots=False)
        a=bmp.to_numpy().copy()
        assert a.ndim==3
        return a
    finally:
        if bmp is not None:bmp.close()
        p.close()
def mupdf(doc,i):
    p=doc[i]
    pix=p.get_pixmap(matrix=fitz.Matrix(.68,.68),annots=False)
    return np.frombuffer(pix.samples,dtype='uint8').reshape(pix.height,pix.width,pix.n).copy()
def dsum(counts,a,b):
    counts['pages']+=1
    if a.shape!=b.shape:
        counts['shape']+=1;return
    counts['area']+=a.shape[0]*a.shape[1]
    if np.array_equal(a,b):return
    counts['changed']+=1
    delta=np.abs(a.astype(np.int16)-b).max(axis=2)
    counts['peak']=max(counts['peak'],int(delta.max()))
    counts['different']+=int(np.count_nonzero(delta))
    counts['gt1']+=int(np.sum(delta>1))
    counts['gt8']+=int(np.sum(delta>8))
    counts['gt32']+=int(np.sum(delta>32))

def audit(split,names):
    version_str=version('pypdfium2')
    folder=DATA/'render-final';folder.mkdir(exist_ok=True)
    path=folder/(split+'.json')
    info=dict(engine=version_str,source=sha(Path(__file__)),scale=1.25,split=split,cases={})
    prior=DATA/'second-render'/(split+'.json')
    if prior.exists()and not path.exists():
        prev=read(prior)
        assert prev['engine']==info['engine'] and prev['scale']==1.25 and prev['split']==split
        assert prev['source']==sha(Path(__file__).with_name('second_render.py'))
        info['cases']=prev['cases']
    if path.exists():
        loaded=read(path)
        assert {k:v for k,v in loaded.items()if k!='cases'}=={k:v for k,v in info.items()if k!='cases'}
        info=loaded
    for d,files,sigs in available(split):
        cases=info['cases'].setdefault(d.name,{})
        target=files[1]
        for label in ['self']+names:
            if label=='self':res=target
            else:
                root=DATA/'outputs'/('gamma_observed'if label=='gamma'else label)/d.name
                meta=root/'run.json'
                if not meta.exists():
                    if '--partial'in sys.argv:continue
                    raise FileNotFoundError(label+'/'+d.name)
                run=read(meta)
                assert run['input_sha256']==sigs
                if not run.get('ok') or not(root/'raw.pdf').is_file():
                    cases[label]=dict(ok=False)
                    continue
                res=root/'raw.pdf'
                assert sha(res)==run['out']['raw.pdf']
            if label in cases and cases[label].get('ok'):
                assert cases[label]['sha']==sha(res)
                continue
            counts=Counter();anomaly=Counter();second=Counter()
            with fitz.open(target)as left,fitz.open(res)as right:
                assert len(left)==len(right)
                for i in range(len(left)):
                    if left[i].read_contents()!=right[i].read_contents():anomaly['streams']+=1
                    if left[i].rect!=right[i].rect or left[i].cropbox!=right[i].cropbox or left[i].rotation!=right[i].rotation:anomaly['bounds']+=1
                    if base_text(left[i])!=base_text(right[i]):anomaly['text']+=1
                    dsum(anomaly,mupdf(left,i),mupdf(right,i))
                    if i%32==31:fitz.TOOLS.store_shrink(85)
            with pdfium.PdfDocument(str(target))as a,pdfium.PdfDocument(str(res))as b:
                assert len(a)==len(b)
                for i in range(len(a)):
                    aa=paint(a,i);bb=paint(b,i)
                    dsum(counts,aa,bb)
                    if label=='self' or not np.array_equal(aa,bb):dsum(second,aa,paint(a,i))
            cases[label]=dict(ok=True,sha=sha(res),pdfium=dict(counts),same_again=dict(second),mupdf=dict(anomaly))
            save(path,info)
            gc.collect();fitz.TOOLS.store_shrink(95)
        print(d.name,len(cases),flush=True)
    for t in ['self']+names:
        group=[a[t]for a in info['cases'].values()if a.get(t,{}).get('ok')]
        print(t,len(group),flush=True)
        for engine in ['mupdf','pdfium']:
            c=sum((Counter(v[engine])for v in group),Counter())
            c['peak']=max([v[engine].get('peak',0)for v in group]+[0])
            print(' ',engine,dict(c),flush=True)
if __name__=='__main__':audit(sys.argv[1],sys.argv[2].split(','))
