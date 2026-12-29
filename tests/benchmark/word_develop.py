"""Earlier English papers only. Secondary hyphen diagnostic.
Never select cases by success or failure. Never use a reader file.
"""
import os,sys,json,gc,time,subprocess,hashlib
from pathlib import Path
if os.name=='nt':
    import ctypes
    z=ctypes.windll.kernel32
    z.SetErrorMode(z.GetErrorMode()|2)
import extension_gate,run,grade
from run import HERE,DATA,sha,read,save
from collections import Counter
import fitz
assert DATA==HERE/'extension'
folder=HERE/'word-development'
def pin(f,record):
    f.parent.mkdir(parents=True,exist_ok=True)
    if not f.exists():save(f,record)
    assert read(f)==record
def go(tag,html):
    assert html.is_file()
    before=sha(html)
    assert before=='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'if tag=='pf099'else tag.startswith('pfword')
    tasks=list(run.available('hold'))
    assert len(tasks)==72 and not(folder/'outputs').is_symlink()
    pin(folder/(tag+'.json'),dict(files={d.name:x for d,files,x in tasks},program=before,adapter=sha(HERE/'match.mjs'),score=sha(HERE/'grade.py'),script=sha(Path(__file__))))
    os.environ['PF_TEST']=str(html)
    grade.DATA=run.DATA=folder
    counter=Counter();gained=Counter()
    for i,(d,files,x)in enumerate(tasks):
        target=folder/'outputs'/tag/d.name
        dest=folder/'scores'/(d.name+'-'+tag+'.json')
        receipt=target/'run.json'
        if not receipt.is_file():
            subprocess.run([sys.executable,HERE/'ramcheck.py','3700','15000'],check=True,stdout=subprocess.DEVNULL)
            assert sha(html)==before and [sha(p)for p in files]==x
            target.mkdir(parents=True,exist_ok=True)
            start=time.monotonic()
            try:details=dict(ok=True,**run.runpf(tag,files,x,target))
            except Exception as e:details=dict(ok=False,error=type(e).__name__)
            assert [sha(p)for p in files]==x
            pin(receipt,dict(tool=tag,input_sha256=x,key=d.name,**details,sec=round(time.monotonic()-start,2),
                          out={p.name:sha(p)for p in target.iterdir()if p.suffix in ('.pdf','.json')}))
        frozen=read(receipt)
        assert frozen['input_sha256']==x and all(sha(target/p)==h for p,h in frozen['out'].items())
        assert not frozen['ok']or frozen['qa']==before
        if not dest.is_file():
            with fitz.open(files[1])as book:r=grade.grade_one(d,tag,book,{})
            assert not sum(r['issues'].values()),r['issues']
            pin(dest,r)
        items={r['id']:r for r in read(dest)['rows']if r['method']==tag}
        beforefile=dest.with_name(d.name+'-pf099.json')
        counter.update(t['result']for t in items.values())
        if tag!='pf099' and beforefile.is_file():
            orig={r['id']:r for r in read(beforefile)['rows']if r['method']=='pf099'}
            assert set(orig)==set(items)
            gained.update((orig[u]['result'],v['result'])for u,v in items.items()if v['pred']!=orig[u]['pred'])
        print(i+1,d.name,dict(counter),dict(gained),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
if __name__=='__main__':go(sys.argv[1],Path(sys.argv[2]))
