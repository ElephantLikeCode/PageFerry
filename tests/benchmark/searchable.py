"""Transform a fixed public input set. Do not use reference text for OCR."""
from pathlib import Path
import os,sys,hashlib,json,fitz,gc,subprocess
from scan_sources import read,save,sha
from scan_stage import once
from ocr_models import models,records
from ocr_layer import invisible,layer,zoom,lang
here=Path(__file__).parent.resolve()
study=Path(os.environ.get('PF_FIRST',here)).resolve()
parent=study/'scans';trial=study/'searchable'
def h(data):return hashlib.sha256(data).hexdigest()
def release():
    gc.collect();fitz.TOOLS.store_shrink(96)
def room():
    subprocess.run([sys.executable,here/'ramcheck.py','3820','8700'],check=True,stdout=subprocess.DEVNULL)
def put(p,buf):
    if p.is_file():assert sha(p)==h(buf)
    else:p.write_bytes(buf)
def check(d):
    seen=[]
    for page in d:
        a=[(x.type[1],x.info.get('title'),x.info.get('content'),[list(t)for t in x.vertices or []])for x in page.annots()]
        seen.append((list(page.rect),h(page.get_pixmap(annots=False).samples),a))
    return seen
def render(page,model):
    if not page.get_images()and not page.read_contents().strip():return None,0,'blank'
    pix=page.get_pixmap(dpi=zoom,alpha=False,colorspace=fitz.csRGB,annots=False)
    assert pix.n==3 and pix.width*pix.height<=13_000_000
    key=hashlib.sha256(json.dumps([zoom,pix.width,pix.height,lang,records],sort_keys=True).encode())
    key.update(pix.samples_mv)
    del pix
    digest=key.hexdigest()
    cache=trial/'cache'/(digest+'.pdf')
    report=cache.with_suffix('.json')
    if report.exists():
        record=read(report)
        assert sha(cache)==record['layer']
        return cache.read_bytes(),record['words'],digest
    data,n=invisible(page,model)
    put(cache,data)
    once(report,dict(layer=sha(cache),words=n,render=digest))
    return data,n,digest
def add(p,dest,model):
    assert p.name in ['old.pdf','new.pdf']
    marker=trial/'docs'/sha(p)
    pdf=marker.with_suffix('.pdf');status=marker.with_suffix('.json')
    if not status.is_file():
        room()
        with fitz.open(p)as d:
            original=check(d);counts=[];renders=[]
            assert all(not page.get_text()for page in d)
            for pg in d:
                buf,n,key=render(pg,model)
                counts.append(n);renders.append(key)
                if buf and n>0:assert layer(pg,buf)==n
                release()
            body=d.tobytes(garbage=3,deflate=True,no_new_id=True)
            with fitz.open(stream=body,filetype='pdf')as test:
                assert check(test)==original
                assert counts==[len(pg.get_text('words'))for pg in test]
            put(pdf,body)
            save(status,dict(original=sha(p),output=sha(pdf),words=counts,rasters=renders))
        release()
    meta=read(status)
    assert meta['original']==sha(p)and sha(pdf)==meta['output']
    put(dest,pdf.read_bytes())
    return meta
def prepare():
    model=models()
    trial.mkdir(exist_ok=True)
    assert trial.parent==parent.parent and not trial.is_symlink()
    for k in ['cache','docs','pairs']:(trial/k).mkdir(exist_ok=True)
    index=read(parent/'ready.json')['inputs']
    assert read(parent/'before.json')['ready']==sha(parent/'ready.json')and len(index)==70
    stamp=dict(terms=sha(here/'searchable-plan.md'),engine=sha(here/'ocr_layer.py'),
         source=sha(here/'ocr_models.py'),adapter=sha(Path(__file__)),reference=sha(parent/'before.json'),
         ready=sha(parent/'ready.json'),dpi=zoom,languages=lang,models=records,library=fitz.VersionBind)
    once(trial/'preprocess.json',stamp)
    results={};sources={}
    for name,item in sorted(index.items()):
        org=parent/'pairs'/name;dest=trial/'pairs'/name;dest.mkdir(exist_ok=True)
        assert not dest.is_symlink()and dest.resolve().parent==trial/'pairs'
        assert sha(org/'lock.json')==item['lock'] and sha(org/'truth.json')==item['truth']
        assert [sha(org/f)for f in ('old.pdf','new.pdf')]==item['inputs']
        state=read(org/'lock.json')
        assert state['personal']is False and state['n']>0
        for f in ('old.pdf','new.pdf'):
            meta=add(org/f,dest/f,model)
            sources[meta['original']]=meta
        put(dest/'truth.json',(org/'truth.json').read_bytes())
        values=[sha(dest/f)for f in ('old.pdf','new.pdf')]
        state['input_sha256']=values
        state['prior']=item['lock']
        once(dest/'lock.json',state)
        results[name]={**item,'inputs':values,'lock':sha(dest/'lock.json')}
        print(name,len(results),len(sources),sum(meta['words']),flush=True)
    once(trial/'ready.json',dict(inputs=results,source=sha(trial/'preprocess.json'),documents=sources))
    print('ready',len(results),len(sources),sha(trial/'ready.json'),flush=True)
if __name__=='__main__':prepare()
