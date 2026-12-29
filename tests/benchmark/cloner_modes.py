"""Check alternative coordinate strategies for the SAME Cloner page matcher.
Run separately after the public references are frozen. No access to lookup.json.
"""
from run import *
from authentic import items,match,scan,structure
import tempfile,gc
script=Path(__file__).resolve()
modes={'align':'page_box','exactmap':'exact'}
def execute(files,out,mode):
    old,new=files
    args=[sys.executable,'-c','from pdf_cloner.cli import main;main()','transfer',old,new,'--auto-match','--align',mode,
          '--categories','annotations','--merge','annotations=replace','-o',out/'raw.pdf']
    p=subprocess.run(args,cwd=out,capture_output=True,env=environment(),timeout=360)
    return p.returncode

def cohort():
    base=DATA/'cloner-control'
    base.mkdir(exist_ok=True)
    meta=dict(source=sha(script),raw=sha(DATA/'authentic/seal.json'),normalized=sha(DATA/'open-review/clean-inputs.json'),inputs={},modes=modes)
    for g in ('cleanfront','cleandup','reviews','reviewneg'):
        for d,fs,sigs in available(g):
            meta['inputs'][d.name]=sigs
    seal=base/'plan.json'
    if seal.exists():assert meta==read(seal)
    else:save(seal,meta)
    return base

def normalized(group):
    for d,fs,sigs in available(group):
        for tag,mode in modes.items():
            out=DATA/'outputs'/tag/d.name
            out.mkdir(exist_ok=True,parents=True)
            rec=out/'run.json'
            if rec.exists():
                assert read(rec)['input_sha256']==sigs and read(rec)['mode']==mode
                continue
            with fitz.open(fs[1])as pdf:assert not any(list(p.annots())for p in pdf)
            start=time.monotonic()
            a=dict(tool=tag,mode=mode,key=d.name,input_sha256=sigs)
            try:
                code=execute(fs,out,mode)
                a.update(exit=code,ok=code==0 and (out/'raw.pdf').is_file())
            except subprocess.TimeoutExpired:a.update(ok=False,error='TimeoutExpired')
            assert sigs==[sha(f)for f in fs]
            a.update(sec=round(time.monotonic()-start,2),out={f.name:sha(f)for f in out.glob('*.pdf')})
            save(rec,a)
            print(group,d.name,tag,a['ok'],flush=True)

def true_original(base):
    file=base/'original.json'
    rows=read(file)if file.exists()else {k:{}for k in modes}
    for key,a,b,m in items():
        for tag,mode in modes.items():
            if key in rows[tag]:continue
            case=dict(n=m['n'],written=False,error='',retried=0,provided=0,strict=0,lf=0,geometry=0,integrity=None)
            with fitz.open(a)as source:
                original=scan(source)
            with tempfile.TemporaryDirectory(prefix='mz',dir=base)as f:
                start=time.monotonic()
                try:code=execute([a,b],Path(f),mode)
                except subprocess.TimeoutExpired:code=1;case['error']='timeout'
                result=Path(f)/'raw.pdf'
                if code or not result.is_file():case['error']=case['error']or'missing'
                else:
                    with fitz.open(b)as blank,fitz.open(result)as pdf:
                        after=scan(pdf)
                        case.update(written=True,provided=len(after),integrity=structure(blank,pdf),sha=sha(result))
                        for how in ['strict','lf','geometry']:case[how]=len(match(original,after,how))
                case['seconds']=round(time.monotonic()-start,2)
                rows[tag][key]=case
            assert [sha(a),sha(b)]==[m['origin'],m['input_sha256'][1]]
            save(file,rows)
            print('original',key,tag,case['strict'],case['n'],flush=True)
            gc.collect();fitz.TOOLS.store_shrink(92)
    for t,z in rows.items():
        print(t,len(z),sum(q['strict']for q in z.values()),sum(q['geometry']for q in z.values()))
if __name__=='__main__':
    base=cohort()
    for study in sys.argv[1:]:
        if study=='raw':true_original(base)
        else:
            assert study in ('cleanfront','cleandup','reviews','reviewneg')
            normalized(study)
