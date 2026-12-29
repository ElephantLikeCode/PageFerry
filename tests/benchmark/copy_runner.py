"""Published native reader copies; every run is locked and replayable."""
from copy_grade import *
assert here==Path(__file__).resolve().parent
from run import runpf,cli,environment
from pen_run import client_call
from cloner_modes import execute
from urllib.error import HTTPError
import os,subprocess,importlib.util
from pathlib import Path
packs={'pf058':'release-test.html','pf083':'test83.html','pf088':'test88.html'}
scopes=['native','edition','ordinary']
extra_tools=['ranges','lift','unique']
def ready(scope):
    assert scope in scopes
    docs=lock();stage=read(base/'before.json')
    assert stage['stage']==signature(here/'copy_stage.py')and stage['read']==signature(base/'read-all.json')
    if scope!='native':
        pairs=read(base/'full.json')
        assert pairs['before']==signature(base/'before.json')
    def item(k,mode,m,d,suite,**meta):
        a=raw/k/'read.pdf'
        b=(base/'controls'if mode in controls else raw)/k/(mode+'.pdf')
        assert [signature(a),signature(b)]==[m['sha256'],d]
        return dict(source=k,mode=mode,inputs=[m['sha256'],d],tools=suite,inspect=inspection(k),n=sum(m['marks'].values()),**meta)
    jobs={}
    if scope=='native':
        for k,h in stage['groups'].items():
            f=base/'controls'/k/'ready.json';assert signature(f)==h
            ctrl=read(f)['controls']
            for mode in controls:
                spec=ctrl[mode]
                suite=tools+['unique','lift']+(['ranges']if mode!='mixed'else[])
                jobs[k+'-'+mode]=item(k,mode,docs[k],spec['sha256'],suite,seq=spec['seq'])
    else:
        for key,p in pairs['editions'].items():
            if p['exclude']or bool(p['native'])!=(scope=='edition'):continue
            if scope=='ordinary'and p['mode']!='paper':continue
            mode=p['mode'];k=p['id']
            suite=tools+['unique']if scope=='edition'else['cloner','fixed','maforn','gamma']
            jobs[key]=item(k,mode,docs[k],p['target'],suite)
    root=base/scope;root.mkdir(exist_ok=True)
    versions={k:signature(here/f)for k,f in packs.items()}
    for n in ['83','88']:assert read(here/('build'+n+'.json'))['test']==versions['pf0'+n]
    inspect=['copy_runner.py','copy_grade.py','copy_stage.py','reading_copies.py','reading_gather.py',
            'native_score.py','native_pairs.py','authentic.py','direct_original.py','gold.py','run.py','match.mjs',
            'pen_run.py','cloner_modes.py','gamma_control.py']
    code={f:signature(here/f)for f in inspect}
    for name in ('gamma_local','gamma_review'):code[name]=signature(Path(importlib.util.find_spec(name).origin))
    record=dict(source=signature(base/('before.json'if scope=='native'else'full.json')),code=code,packs=versions,cases=jobs)
    marker=root/'registered.json'
    if not marker.is_file():assert not list(root.glob('outputs/*/*/run.json'))
    save(marker,record)
    return jobs
def pair(j):
    k=j['source'];mode=j['mode']
    files=[raw/k/'read.pdf',(base/'controls'if mode in controls else raw)/k/(mode+'.pdf')]
    assert [signature(f)for f in files]==j['inputs']
    assert all(p.is_file()and not p.is_symlink()and p.resolve().is_relative_to(base.resolve())for p in files)
    return files
def lift(files,out,seq):
    # Additional simple reference. 'unique' sees no correspondence.
    from pypdf import PdfReader,PdfWriter
    from pypdf.generic import ArrayObject,NameObject
    if seq is None:
        with fitz.open(files[0])as a,fitz.open(files[1])as b:
            loc=concordance(a,b)
    else:loc={p:i for i,p in enumerate(seq)if p!=None and seq.count(p)==1}
    src=PdfReader(files[0]);dest=PdfWriter(clone_from=files[1])
    pos=0
    for n,p in enumerate(src.pages):
        if n not in loc:continue
        q=dest.pages[loc[n]]
        for v in p['/Annots']if '/Annots'in p else[]:
            obj=v.get_object()
            if obj.get('/Subtype')not in ['/Highlight','/Underline','/Squiggly','/StrikeOut','/FreeText','/Square',
                    '/Circle','/Line','/Ink','/Stamp','/Text','/Polygon','/PolyLine']:continue
            item=obj.clone(dest,ignore_fields=['/P','/Popup','/A','/AA','/IRT','/FS','/ExData','/RichMediaContent'])
            item[NameObject('/P')]=q.indirect_reference
            if '/Annots'not in q:q[NameObject('/Annots')]=ArrayObject()
            q['/Annots'].append(getattr(item,'indirect_reference',None)or dest._add_object(item))
            pos+=1
    if pos:
        with (out/'raw.pdf').open('xb')as h:dest.write(h)
def one(tag,files,folder,j,client):
    assert tag in j['tools']
    if tag in packs:
        os.environ['PF_TEST']=str(here/packs[tag])
        runpf(tag,files,j['inputs'],folder)
    elif tag in ('cloner','fixed','maforn'):cli(tag,files,folder)
    elif tag in ('align','exactmap'):
        if execute(files,folder,'exact'if tag=='exactmap'else'page_box'):raise RuntimeError('cloner')
    elif tag=='gamma':return client_call(files,folder,client)
    elif tag in ('lift','unique'):lift(files,folder,j['seq']if tag=='lift'else None)
    elif tag=='ranges':
        text=','.join(f'{i+1}-{i+1}->{p+1}-{p+1}'for i,p in sorted((i,p)for p,i in enumerate(j['seq'])if i!=None))
        args=[sys.executable,'-c','from pdf_cloner.cli import main; main()','transfer',*files,'--ranges',text,
              '--categories','annotations','--merge','annotations=replace','-o',folder/'raw.pdf']
        subprocess.run(args,capture_output=True,cwd=folder,env=environment(),timeout=360,check=True)
    else:raise ValueError(tag)
    return client
def check(folder,j,tag):
    v=read(folder/'run.json')
    assert v['inputs']==j['inputs']and v['method']==tag
    assert v['files']=={p.name:signature(p)for p in folder.glob('*.pdf')}
    return v
def run(scope,tag):
    plan=ready(scope)
    if tag=='lock':
        print('registered',scope,len(plan),signature(base/scope/'registered.json'))
        return
    assert tag in tools+extra_tools
    client=None
    seen=0
    for key,j in plan.items():
        if tag not in j['tools']:continue
        folder=base/scope/'outputs'/tag/key
        folder.mkdir(exist_ok=True,parents=True)
        if (folder/'run.json').exists():
            check(folder,j,tag)
            continue
        files=pair(j)
        heavy=tag in packs
        if scope!='ordinary'or seen%2==0:
            subprocess.run([sys.executable,here/'ramcheck.py','3700'if heavy else'3180','38000'],check=True,stdout=subprocess.DEVNULL)
        assert not list(folder.glob('*.pdf'))
        seen+=1
        t=time.monotonic()
        status='ok'
        try:client=one(tag,files,folder,j,client)
        except HTTPError as e:
            if e.code in (403,429):raise
            status='http-'+str(e.code)
        except Exception as e:status=type(e).__name__
        s=round(time.monotonic()-t,2)
        assert pair(j)==files
        result={f.name:signature(f)for f in folder.glob('*.pdf')}
        save(folder/'run.json',dict(inputs=j['inputs'],method=tag,files=result,seconds=s,status=status))
        print(scope,key,tag,status,','.join(result)or'none',s,flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
if __name__=='__main__':run(*sys.argv[1:])
