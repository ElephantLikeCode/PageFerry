"""FreeText competition. Reject unregistered files; never read the scoring key from an adapter."""
from box_finish import *
from pen_run import cloner
import importlib.util
import gc
apps={'pf083':HERE/'test83.html','pf084':HERE/'test84.html'}
tools=[*apps.keys(),'gamma','cloner','align','exactmap','fixed','maforn','zotero','margin11','photocopy']
def register():
    assert sha(DATA/'inputs.json')=='24666b9742cd8df2860ca23df4129eb1c8cc44b60d60930870d6f7b4f3633b7d'
    entries=read(DATA/'inputs.json')
    assert sha(ORIGINAL/'originals.json')
    locks={}
    for d,f,s in available('boxes'):
        assert entries[d.name]==read(d/'lock.json')
        locks[d.name]=sha(d/'lock.json')
    assert len(entries)==len(locks)==28
    source=['box-plan.md','box_finish.py','box_trial.py','box_grade.py','box_guide.mjs','run.py','match.mjs',
        'zotero_engine.mjs','cloner_modes.py','gamma_control.py','pen_run.py']
    digests={k:sha(HERE/k)for k in source}
    for key in ('gamma_review','gamma_local'):
        digests[key+'.py']=sha(Path(importlib.util.find_spec(key).origin))
    for tag,path in apps.items():
        assert read(HERE/('build'+tag[-2:]+'.json'))['test']==sha(path)
    bind=DATA/'prior.json'
    study=dict(books=locks,sources=digests,apps={k:sha(v)for k,v in apps.items()},tools=tools,
               inputs=sha(DATA/'inputs.json'),source=sha(ORIGINAL/'originals.json'),mu=fitz.VersionBind)
    if not bind.is_file():assert not list((DATA/'outputs').glob('*/*/run.json'))
    record(bind,study)
    print('registered',len(locks),len(tools),sha(bind),flush=True)
def private_free(files):
    for f in files:assert f.is_file()and not f.is_symlink()and f.resolve().parent.parent==DATA/'pairs'
def photocopy(files,out):
    """Simple conservative independent reference for unchanged backgrounds.
    Match on unique MuPDF image and geometry. Rebuild PDF with pypdf.
    Public controlled samples only. Not for sensitive or untrusted files.
    """
    from pypdf import PdfReader,PdfWriter,__version__
    from pypdf.generic import ArrayObject,NameObject
    private_free(files)
    def background(f):
        with fitz.open(f)as d:
            return [(tuple(p.mediabox),tuple(p.cropbox),p.rotation,image(p))for p in d]
    a,b=map(background,files)
    src=PdfReader(files[0])
    dest=PdfWriter(clone_from=files[1])
    placed=0
    for n,s in enumerate(src.pages):
        if a.count(a[n])!=1 or b.count(a[n])!=1:continue
        j=b.index(a[n]);q=dest.pages[j]
        for v in (s['/Annots'] if '/Annots' in s else []):
            r=v.get_object()
            if r['/Subtype']!='/FreeText':continue
            z=r.clone(dest,ignore_fields=['/P','/Popup','/A','/AA','/IRT','/FS','/ExData'])
            z[NameObject('/P')]=q.indirect_reference
            if '/Annots' not in q:q[NameObject('/Annots')]=ArrayObject()
            q['/Annots'].append(getattr(z,'indirect_reference',None) or dest._add_object(z))
            placed+=1
    if placed:
        with (out/'raw.pdf').open('wb')as g:dest.write(g)
    return dict(placed=placed,version=__version__)
def notes(f):
    with fitz.open(f)as z:
        for p in z:
            for j,a in enumerate(p.annots()):
                if a.type[1]!='FreeText':continue
                # Adapt a native free text annotation as a Zotero text box.
                # Reader coordinates, no input or destination text hints.
                box=list(a.rect*~p.transformation_matrix)
                da=z.xref_get_key(a.xref,'DA')[1]
                match=re.search(r'([0-9]+[.]?[0-9]*)\s+Tf\b',da)
                spec=dict(pageIndex=p.number,rects=[box],rotation=0)
                if match:spec['fontSize']=float(match.group(1))
                yield dict(key='box-%d-%d'%(p.number,j),type='text',comment=a.info['content'],position=spec)
def drive(tag,folder,files,sigs,client):
    private_free(files)
    if tag in apps:
        app=apps[tag]
        proc=subprocess.run(['node',HERE/'box_guide.mjs',app,*files,folder],capture_output=True,timeout=330)
        (folder/'run.log').write_bytes(proc.stderr+proc.stdout)
        if proc.returncode:raise RuntimeError('PageFerry adapter')
        return dict(qa=sha(app),exit=0)
    elif tag in ('cloner','fixed','maforn'):return cli(tag,files,folder)
    elif tag in ('align','exactmap'):
        t=cloner(files,folder,'exact'if tag=='exactmap'else'page_box')
        if t or not (folder/'raw.pdf').is_file():raise RuntimeError('cloner '+str(t))
        return dict(exit=t)
    elif tag=='photocopy':return photocopy(files,folder)
    elif tag=='gamma':
        from gamma_review import solve
        from gamma_control import RecordedClient
        import gamma_local
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        gamma_local.dest=folder
        for trial in range(2):
            try:
                if not client:client.append(RecordedClient())
                _,rows,initial=solve(*files,folder.name,folder,client[0])
                return dict(imported=len(rows),flags=dict(Counter(initial.values())))
            except HTTPError as e:
                if e.code not in [409,507]or trial or (folder/'raw.pdf').exists():raise
                client.clear();time.sleep(6)
    elif tag in ('zotero','margin11'):
        items=dict(input_sha256=sigs,annotations=list(notes(files[0])))
        f=folder/'positions.json'
        args=['node','--experimental-strip-types',HERE/'zotero_engine.mjs',LAB/'src',*files,*([f,'-']if tag=='zotero'else['-',f])]
        p=subprocess.run(args,input=json.dumps(items,ensure_ascii=True).encode(),capture_output=True,timeout=330)
        (folder/'run.log').write_bytes(p.stdout+p.stderr)
        if p.returncode:raise RuntimeError('plugin')
        rows=read(f)
        assert len(rows)==len({i['key']for i in rows}) and {i['key']for i in rows}<=set(i['key']for i in items['annotations'])
        return dict(imported=len(items['annotations']),returned=len(rows),statuses=dict(Counter(i['status']for i in rows)))
    raise ValueError('Method')
def run_trial(tag):
    assert tag in tools
    queue=[]
    for d,files,sigs in available('boxes'):
        folder=DATA/'outputs'/tag/d.name
        folder.mkdir(exist_ok=True,parents=True)
        path=folder/'run.json'
        if path.exists():
            assert read(path)['input_sha256']==sigs
            continue
        subprocess.run([sys.executable,HERE/'ramcheck.py',str(3700 if tag in apps else 3180),'31800'],check=True,stdout=subprocess.DEVNULL)
        start=time.monotonic();row=dict(key=d.name,input_sha256=sigs,tool=tag)
        try:row.update(drive(tag,folder,files,sigs,queue),ok=True)
        except Exception as err:
            row.update(ok=False,error=type(err).__name__,detail=str(err)[:121])
            if isinstance(err,HTTPError)and err.code in (429,403):raise
        assert [sha(f)for f in files]==sigs
        row.update(sec=round(time.monotonic()-start,2),out={f.name:sha(f)for f in folder.iterdir()if f.is_file()and f.name not in ('run.log','run.json')})
        record(path,row)
        print(tag,d.name,row.get('error','ok'),row.get('detail',''),row['sec'],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(95)
if __name__=='__main__':
    tag=sys.argv[1]
    register()
    if tag=='register':pass
    elif tag in ('ledger','partial'):
        from box_grade import grade
        grade(tools,tag=='partial')
    else:run_trial(tag)
