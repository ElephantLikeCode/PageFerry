"""Offline adapters. Reads only input PDFs and hash locks. Never reads gold ranges.
Gamma receives only allowlisted public or artificial data via loopback.
Run from the repo root with PF_LAB, PF_TOOLS, PF_MAFORN and PYTHONPATH set.
"""
import sys,os,subprocess,json,hashlib,fitz,re,time
from pathlib import Path
from collections import Counter
from urllib.error import HTTPError
from fetch import DATA,digest
PF=Path.cwd()
LAB=Path(os.environ.get("PF_TOOLS",PF/'local/crosslab')).resolve()
MAF=Path(os.environ.get("PF_MAFORN",Path(os.environ.get("PF_AUDIT","missing"))/"external/maforn/main.py")).resolve()
HERE=Path(__file__).resolve().parent
def read(f):return json.loads(f.read_text(encoding="utf8"))
def save(f,x):f.write_text(json.dumps(x,ensure_ascii=True,separators=(',',':')),encoding="utf8")
def sha(file):return digest(file.read_bytes())
def available(split,limit=''):
    for d in sorted((DATA/'pairs').glob('*')):
        if not (d/'lock.json').is_file()or d.is_symlink()or d.resolve().parent!=DATA/'pairs':continue
        meta=read(d/'lock.json')
        if meta['split']!=split or not meta['n'] or (limit and not re.fullmatch(limit,d.name)):continue
        assert meta.get('personal',True)==False and meta['group']in ['paper','controls','mozilla','bilingual','edition']
        if meta['group']=='paper':assert re.fullmatch(r'ar[0-9]{2}',d.name)
        files=[d/'old.pdf',d/'new.pdf']
        assert all(not f.is_symlink()and f.resolve().parent==d for f in files)
        assert [sha(f)for f in files]==meta['input_sha256']
        yield d,files,meta['input_sha256']
def environment():
    p=os.environ.copy()
    p['PYTHONPATH']=os.pathsep.join(map(str,[LAB/'src/cloner/src',LAB/'src/pdfanno',LAB/'deps',p.get('PYTHONPATH','')]))
    p.update(OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',MKL_NUM_THREADS='1',OPENCV_FOR_THREADS_NUM='1')
    return p
def cli(tool,files,out):
    old,new=files
    c=[sys.executable,'-c']
    dest=out/'raw.pdf'
    if tool=='maforn':args=[sys.executable,MAF,old,new,dest]
    elif tool=='pdfanno':
        args=c+['from pdfanno.cli import app;app()','diff',old,new,'--json']
    else:
        with fitz.open(new)as v:
            if any(list(p.annots())for p in v)and tool!='merge':raise ValueError("Refuse replacement on annotated targets")
        option=['--auto-match','--align','content_aware'] if tool in ('cloner','merge') else []
        if tool=='align':option=['--auto-match']
        args=c+['from pdf_cloner.cli import main; main()','transfer',old,new,*option,'--categories','annotations','-o',dest]
        if tool!='merge':args+=['--merge','annotations=replace']
    proc=subprocess.run(args,capture_output=True,cwd=out,env=environment(),timeout=360)
    log=proc.stderr+(b''if tool=='pdfanno'else proc.stdout)
    (out/'run.log').write_bytes(log)
    if tool=='pdfanno':
        obj=json.loads(proc.stdout.decode('utf8'))
        assert isinstance(obj.get('results'),list)
        save(out/'positions.json',obj)
    elif proc.returncode or not dest.is_file():raise RuntimeError('exit '+str(proc.returncode)+' in '+out.name)
    return {'exit':proc.returncode}
def runmargin(files,sigs,out):
    from margin_source import stream,parse_old
    data={'input_sha256':sigs}
    for name,f in zip(['old','new'],files):
        with fitz.open(f)as doc:
            pages=[stream(p)for p in doc]
            data[name]=pages
            if name=='old':data['annotations']=[z for p,pg in zip(doc,pages)for z in parse_old(p,pg)]
    proc=subprocess.run(['node','--experimental-strip-types',HERE/'proposals.mjs',LAB/'src/margin/src/analysis.ts'],
        input=json.dumps(data,ensure_ascii=True,separators=(',',':')).encode(),capture_output=True,timeout=340,cwd=out)
    (out/'run.log').write_bytes(proc.stderr)
    if proc.returncode:raise RuntimeError('exit '+str(proc.returncode))
    save(out/'positions.json',json.loads(proc.stdout.decode('utf8')))
    return dict(exit=0)
def runpf(tool,files,sigs,out):
    packed=DATA/'baseline/test.html' if tool=='pf04'else Path(os.environ.get('PF_TEST','qa/test.html')).resolve()
    proc=subprocess.run(['node',HERE/'match.mjs',packed,*files,out],capture_output=True,timeout=330)
    (out/'run.log').write_bytes(proc.stderr+proc.stdout)
    if proc.returncode:raise RuntimeError('exit '+str(proc.returncode))
    return dict(exit=0,qa=sha(packed))
def run(choices,split,limit=''):
    api=None
    for d,files,sigs in available(split,limit):
        for name in choices:
            assert re.fullmatch(r'pf\w+|gamma|margin|maforn|cloner|fixed|align|merge|pdfanno',name)
            out=DATA/'outputs'/name/d.name
            out.mkdir(parents=True,exist_ok=True)
            rec=out/'run.json'
            if rec.exists():
                assert read(rec)['input_sha256']==sigs
                if read(rec).get('ok'):continue
                if '--retry' not in sys.argv:continue
            started=time.monotonic()
            row=dict(tool=name,input_sha256=sigs,key=d.name)
            try:
                if name=='gamma':
                    from gamma_review import Client,solve
                    if api is None:api=Client()
                    _,rows,initial=solve(*files,d.name,out,api)
                    modes=[{'note':b['content'].strip(),'status':initial[b['id']]}for b in rows]
                    save(out/'flags.json',modes)
                elif name=='margin':row.update(runmargin(files,sigs,out))
                elif name.startswith('pf'):row.update(runpf(name,files,sigs,out))
                else:row.update(cli(name,files,out))
                row.update(ok=True)
            except Exception as e:
                row.update(ok=False,error=type(e).__name__,detail=str(e)[:140])
                if isinstance(e,HTTPError)and e.code in(403,429):
                    row['pause']=e.headers.get('Retry-After')
                    print(d.name,name,'paused',e.code,row['pause'],flush=True)
                    save(rec,row)
                    return
            assert sigs==[sha(f)for f in files]
            row.update(sec=round(time.monotonic()-started,2),out={p.name:sha(p) for p in out.iterdir()if p.name not in ('run.json','run.log') and p.is_file()})
            save(rec,row)
            print(d.name,name,row.get('error','ok'),row['sec'],row.get('detail',''),flush=True)
if __name__=='__main__':
    run(sys.argv[1].split(','),sys.argv[2],sys.argv[3] if len(sys.argv)>=4 and not sys.argv[3].startswith('--')else '')
