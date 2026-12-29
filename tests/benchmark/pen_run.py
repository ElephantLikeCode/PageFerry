"""Ink-only controls. Operate on a frozen public catalogue only."""
from run import *
from native_pairs import scan
from cloner_modes import execute as cloner
from zotero_engine import position_data
import shutil
P=Path(__file__).resolve().parent
APPS={'pf058':'release-test.html','pf062':'test62.html'}
TOOLS=['pf058','pf062','cloner','fixed','align','exactmap','maforn','zotero','margin11','gamma']
GROUPS=('inkfront','inkstress')
def allowed(split):
    return TOOLS+(['cloner_guided','pf062_guided']if split=='inkfront'else[])
def seal():
    assert DATA.name=='digits'
    lib=read(DATA/'catalogue.json')
    assert len(lib)==28
    all_={}
    for g in GROUPS:
        for d,f,s in available(g):
            assert read(d/'lock.json')==lib[d.name] and lib[d.name]['map']==sha(d/'lookup.json')
            assert lib[d.name]['input_sha256']==s
            all_[d.name]=sha(d/'lock.json')
    assert set(all_)==set(lib)
    info={name:sha(P/name)for name in ['pen-plan.md','pen_data.py','pen_decode.py','pen_fixture.py','pen_run.py','pen_guide.mjs','pen_score.py','match.mjs','run.py','by_page.js','native_pairs.py','cloner_modes.py','zotero_engine.py','zotero_engine.mjs']}
    out=DATA/'prior.json'
    app={k:sha(DATA.parent/v)for k,v in APPS.items()}
    assert app['pf062']=='4d8f9fa653c41653feeb2bf918c30c95977d8496bd945461bb2c3613abd86f0c'
    assert app['pf058']=='54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2'
    record=dict(files=all_,catalogue=sha(DATA/'catalogue.json'),source=sha(DATA/'origin.json'),scripts=info,apps=app,tools={g:allowed(g)for g in GROUPS})
    if out.exists():assert read(out)==record
    else:
        assert not list((DATA/'outputs').glob('*/*/run.json'))
        save(out,record)
    return record
def client_call(files,dst,client):
    import gamma_local
    from gamma_control import RecordedClient
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    gamma_local.dest=dst
    for no in range(2):
        try:
            if client is None:client=RecordedClient()
            client.replace('raw',*files)
            return client
        except HTTPError as e:
            if e.code not in [409,507]or no:raise
            client=None
            time.sleep(5)
def compare(split,tag):
    prior=seal()
    assert split in GROUPS and tag in allowed(split)
    if tag=='pf062_guided':
        subprocess.run(['node',P/'pen_guide.mjs'],check=True,timeout=750)
        for d,files,sigs in available(split):
            base=DATA/'outputs'/tag/d.name
            path=base/'run.json';row=read(path)
            assert row['input_sha256']==sigs
            row.update(qa=prior['apps']['pf062'],key=d.name,tool=tag,out={f.name:sha(f)for f in base.glob('*.pdf')})
            save(path,row)
        return
    client=None
    for d,files,sigs in available(split):
        src,dst=files
        folder=DATA/'outputs'/tag/d.name;folder.mkdir(parents=True,exist_ok=True)
        path=folder/'run.json'
        if path.exists():
            assert read(path)['input_sha256']==sigs
            continue
        if tag in APPS:
            os.environ['PF_TEST']=str(DATA.parent/APPS[tag])
            run([tag],split,d.name)
            continue
        start=time.perf_counter()
        rec=dict(tool=tag,key=d.name,input_sha256=sigs)
        try:
            if tag in ('cloner','fixed','maforn'):cli(tag,files,folder)
            elif tag in ('align','exactmap'):
                mode='exact'if tag=='exactmap'else'page_box'
                if cloner(files,folder,mode)!=0:raise RuntimeError('cloner')
            elif tag in ('zotero','margin11'):
                items=position_data(src,sigs,True)
                assert len(items['annotations'])==read(d/'lock.json')['n']
                fn=folder/'positions.json'
                out=[fn,'-']if tag=='zotero'else['-',fn]
                args=['node','--experimental-strip-types',P/'zotero_engine.mjs',LAB/'src',src,dst,*out]
                call=subprocess.run(args,input=json.dumps(items,ensure_ascii=True).encode(),capture_output=True,timeout=340)
                (folder/'run.log').write_bytes(call.stderr+call.stdout)
                if call.returncode:raise RuntimeError('plugin')
                want={i['key']for i in items['annotations']}
                got=read(fn)
                assert len(got)==len({i['key']for i in got})and all(i['key']in want for i in got)
                rec['proposals']=len(got)
            elif tag=='cloner_guided':
                target=folder/'raw.pdf'
                # All 25 source sheets in this mode have a known target.
                seq=read(d/'lookup.json');assert seq==[-1]+list(range(25))
                ranges=','.join(f'{i+1}-{i+1}->{i+2}-{i+2}'for i in range(25))
                cmd=[sys.executable,'-c','from pdf_cloner.cli import main;main()','transfer',src,dst,
                     '--ranges',ranges,'--categories','annotations','--merge','annotations=replace','-o',target]
                p=subprocess.run(cmd,cwd=folder,env=environment(),timeout=330,capture_output=True)
                (folder/'run.log').write_bytes(p.stderr+p.stdout)
                if p.returncode:raise RuntimeError('ranges')
            elif tag=='gamma':client=client_call(files,folder,client)
            else:raise ValueError('tool')
            if tag not in ('zotero','margin11')and not (folder/'raw.pdf').exists():raise RuntimeError('missing PDF')
            rec['ok']=True
        except HTTPError as err:
            if err.code in (429,403):
                save(folder/'throttle.json',dict(code=err.code,wait=err.headers.get('Retry-After'),at=int(time.time())))
                print('paused',d.name,err.code,err.headers.get('Retry-After'),flush=True)
                sys.exit(4)
            rec.update(error='http'+str(err.code),ok=False)
        except (subprocess.TimeoutExpired,RuntimeError,TimeoutError,ConnectionError)as err:
            rec.update(error=type(err).__name__,ok=False)
        assert sigs==[sha(f)for f in files]
        rec.update(sec=round(time.perf_counter()-start,3),out={f.name:sha(f)for f in folder.iterdir()if f.name in ('raw.pdf','positions.json')})
        save(path,rec)
        print(d.name,tag,rec['ok'],rec.get('proposals'),flush=True)
    assert prior==seal()
if __name__=='__main__':
    if len(sys.argv)<2:
        seal();print('prior',sha(DATA/'prior.json'))
    else:compare(sys.argv[1],sys.argv[2])
