"""Run the cross-editor drawing controls. No reference data in automatic jobs."""
from drawing_positions import *
from suni_test import transfer
import copy_runner as runner
import sys,os,subprocess,time
from urllib.error import HTTPError
duties=['pf091','cloner','fixed','align','exactmap','maforn','gamma','unique','suni','ranges']
manual=['ranges','suni']
def catalog():
    positions()
    summary={}
    for k,seq in keys().items():
        for arm in shapes:
            old=stage2/k/(arm+'.pdf')
            assert old.is_file()
            for mode in modes:
                book=lab/'books'/k
                key=k+'-'+arm+'-'+mode
                maps=read(book/(mode+'.json'))
                target=book/(mode+'.pdf')
                src=stage2/'pairs'/key
                fix(src/'old.pdf',old.read_bytes())
                fix(src/'new.pdf',target.read_bytes())
                summary[key]=dict(set=k,revision=mode,editor=arm,inspection=k=='set01',
                    pages=len(seq),n=len(seq)*(12 if arm=='conventional'else 4),
                    hashes=[sig(old),sig(target)],goals=sig(book/(mode+'.json')),roles=maps['roles'])
    files=['drawing_run.py','suni_test.py','copy_runner.py','copy_grade.py','copy_stage.py','run.py','pen_run.py',
           'cloner_modes.py','gamma_control.py','match.mjs','drawing_checklist.md']
    init=dict(parent=sig(stage2/'prepared.json'),scripts={k:sig(here/k)for k in files},
        baseline=sig(here/'test91.html'),tools=duties,manual=manual,jobs=summary)
    fix(stage2/'manifest.json',init)
    print('locked',sig(stage2/'manifest.json'),flush=True)
    return init
def goal(t):
    x=lab/'books'/t['set']/(t['revision']+'.json')
    assert sig(x)==t['goals']
    return read(x)
def inputs(key,t):
    src=stage2/'pairs'/key
    files=[src/(label+'.pdf')for label in ['old','new']]
    assert all(not f.is_symlink()for f in files)
    assert [sig(f)for f in files]==t['hashes']
    return files
def registered():
    positions()
    spec=read(stage2/'manifest.json')
    assert sig(stage2/'prepared.json')==spec['parent']
    assert sig(here/'test91.html')==spec['baseline']
    for k,v in spec['scripts'].items():assert sig(here/k)==v,k
    return spec
def run(tag,study):
    spec=registered()
    if tag not in duties:
        assert re.fullmatch(r'pf09[2-9]',tag)
        proof=read(here/('build'+tag[-2:]+'.json'))
        assert sig(here/('test'+tag[-2:]+'.html'))==proof['test']
        fix(stage2/(tag+'.json'),dict(version=tag,method=proof['test'],base=sig(stage2/'manifest.json')))
    client=None
    for key,j in spec['jobs'].items():
        if study=='design'and not j['inspection']:continue
        d=stage2/'results'/tag/key
        meta=d/'run.json'
        if meta.exists():
            a=read(meta)
            assert a['tool']==tag and a['inputs']==j['hashes']
            assert a['pdf']=={p.name:sig(p)for p in d.glob('*.pdf')}
            continue
        d.mkdir(parents=True,exist_ok=True)
        assert not list(d.glob('*.pdf'))
        files=inputs(key,j)
        if tag in manual:
            lookup=goal(j)
            seq=[None]*lookup['new']
            for i,entry in enumerate(lookup['dest']):
                if entry:seq[entry[0]]=i
        tier='3700' if tag.startswith('pf')else ('3201'if tag in ['suni','gamma']else'3180')
        subprocess.run([sys.executable,here/'ramcheck.py',tier,'33000'],check=True,stdout=subprocess.DEVNULL)
        start=time.monotonic()
        msg='ok'
        try:
            if tag.startswith('pf'):
                os.environ['PF_TEST']=str(here/('test'+tag[-2:]+'.html'))
                runner.runpf(tag,files,j['hashes'],d)
            elif tag=='suni':
                transfer(files[0].parent,lookup,d)
            else:
                info={'tools':duties}
                if tag=='ranges':info['seq']=seq
                client=runner.one(tag,files,d,info,client)
        except HTTPError as e:
            if e.code in (403,429):raise
            msg='http-'+str(e.code)
        except Exception as e:
            msg=type(e).__name__
            (d/'trace.log').write_text(str(e)[:600],encoding='utf8')
        dur=round((time.monotonic()-start)*1000)
        assert inputs(key,j)==files
        row=dict(tool=tag,inputs=j['hashes'],status=msg,elapsed=dur,pdf={p.name:sig(p)for p in d.glob('*.pdf')})
        if tag=='suni'and(d/'audit.json').is_file():row['pairs']=read(d/'audit.json')
        fix(meta,row)
        print(tag,key,msg,dur,'pdf'if'raw.pdf'in row['pdf']else'none',flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
if __name__=='__main__':
    if sys.argv[1]=='lock':catalog()
    else:run(*sys.argv[1:])
