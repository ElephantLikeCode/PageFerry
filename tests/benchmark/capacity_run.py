"""One large input at a time, fail closed on memory pressure."""
from run import *
import psutil
from pathlib import Path
base=Path(__file__).resolve().parent
def trial(tag):
    (d,files,sigs),=available('full')
    root=DATA/'outputs'/tag/d.name
    root.mkdir(parents=True,exist_ok=True)
    rec=root/'run.json'
    if rec.exists():
        print(tag,'prior',read(rec)['ok'],flush=True)
        return
    out=root/'raw.pdf'
    row=dict(tool=tag,input_sha256=sigs,key=d.name)
    inp=None
    env=environment()
    if tag.startswith('pf'):
        app=Path(os.environ.get('PF_RELEASE','dist/PageFerry.html')).resolve()
        row.update(build=sha(app))
        cmd=['node',base/'capacity.mjs',app,*files,out,root/'ui.json']
    elif tag in ('zotero','margin11'):
        from zotero_engine import position_data
        data=position_data(files[0],sigs)
        assert len(data['annotations'])==400
        inp=root/'native.json';save(inp,data)
        out=root/'positions.json'
        dest=[out if tag==t else '-' for t in ('zotero','margin11')]
        cmd=['node','--max-old-space-size=4096','--experimental-strip-types',base/'zotero_engine.mjs',LAB/'src',*files,*dest]
    elif tag in ('cloner','fixed'):
        option=['--auto-match','--align','content_aware']if tag=='cloner'else[]
        cmd=[sys.executable,'-c','from pdf_cloner.cli import main;main()','transfer',*files,*option,'--categories','annotations','-o',out,'--merge','annotations=replace']
    elif tag=='maforn':
        cmd=[sys.executable,MAF,*files,out]
    elif tag=='pdfanno':
        out=root/'positions.json'
        cmd=[sys.executable,'-c','from pdfanno.cli import app;app()','diff',*files,'--json']
    else:raise ValueError(tag)
    if psutil.virtual_memory().available<3400*2**20:
        print('low available before start',tag);return
    start=time.monotonic()
    limit=1500
    peak=0;fail=''
    with (root/'run.log').open('wb')as log, (inp.open('rb')if inp else open(os.devnull,'rb'))as stream, (out if tag=='pdfanno'else root/'stdout.log').open('wb')as stdout:
        p=psutil.Popen(cmd,env=env,stdin=stream,stdout=stdout,stderr=log)
        while p.poll()is None:
            try:tree=[p]+p.children(recursive=True)
            except psutil.NoSuchProcess:break
            ram=0
            for job in tree:
                try:ram+=job.memory_info().rss
                except psutil.Error:pass
            peak=max(peak,ram//2**20)
            if ram>4600*2**20 or psutil.virtual_memory().available<1600*2**20:fail='ram_guard'
            if time.monotonic()-start>limit:fail='timeout'
            if fail:
                for job in tree[::-1]:
                    try:job.terminate()
                    except psutil.Error:pass
                psutil.wait_procs(tree,timeout=8)
                break
            time.sleep(.7)
        code=p.wait(timeout=10)
    assert [sha(f)for f in files]==sigs
    if not fail and (code or not out.exists()):fail='no_result'
    if not fail and tag=='pdfanno':
        try:assert isinstance(read(out)['results'],list)
        except Exception:fail='unreadable'
    row.update(ok=not fail,problem=fail,exit=code,sec=round(time.monotonic()-start,2),peak_tree_mib=peak,
               out={out.name:sha(out)}if out.exists()else{})
    if (root/'ui.json').is_file():row.update(read(root/'ui.json'))
    print(tag,row['ok'],row['problem'],row['sec'],peak,row.get('written'),flush=True)
    save(rec,row)
if __name__=='__main__':
    for tag in sys.argv[1:]:trial(tag)
