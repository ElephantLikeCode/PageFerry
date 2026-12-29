"""Driver for the separate 75 upstream development papers. Locking and geometry are the
same as in the 16-paper follow-up. Only paper IDs 150..224 can enter here.
Use PF_LAB=local/round05/extension. No changes to original ledger scripts.
"""
import os,re,sys,subprocess,runpy
from pathlib import Path
import run
from run import DATA,sha,read,HERE
assert DATA.name=='extension'
def indexed(split,limit=''):
    assert split=='hold'
    f=DATA/'before.json';a=read(f)
    assert a['sample']==sha(DATA/'chosen.json')
    for name,index in a['books'].items():
        assert re.fullmatch('ar(?:1[5-9][0-9]|2[01][0-9]|22[0-4])',name)and index['order']==int(name[2:])
        if not index['n'] or (limit and not re.fullmatch(limit,name)):continue
        d=DATA/'pairs'/name
        assert d.resolve()==d and not d.is_symlink()
        assert index['receipt']==sha(d/'lock.json')
        lock=read(d/'lock.json')
        assert lock['n']==index['n'] and lock['idx']==index['order'] and lock['split']==split
        assert lock['group']=='paper'and lock['personal']is False and lock['original']==index['raw']
        files=[d/'old.pdf',d/'new.pdf']
        assert all(not p.is_symlink() and p.resolve().parent==d for p in files)
        assert [sha(f)for f in files]==lock['input_sha256']
        yield d,files,lock['input_sha256']
run.available=indexed
def launch(cmd):
    import extension_freeze as reg
    reg.freeze()
    if cmd=='register':return
    import grade
    def score(tag):
        group=grade.collect('hold',[tag],True)
        plan=read(DATA/'registration.json')
        count=sum(read(DATA/'pairs'/name/'lock.json')['n']for name in plan['books'])
        assert len(group)==count*len(grade.outputs(tag))
        grade.brief(group)
    def budget(mem):
        subprocess.run([sys.executable,HERE/'ramcheck.py',str(mem),'24300'],stdout=subprocess.DEVNULL,check=True)
    if cmd=='ledger':
        budget(3700)
        import extension_ledger
        extension_ledger.inspect(False)
    elif cmd=='engines':
        import zotero_engine as z
        for d,_,_ in indexed('hold'):
            if any(not(DATA/'outputs'/k/d.name/'run.json').exists() for k in ('zotero','margin11')):
                budget(3600)
                z.run_group('hold',d.name)
        score('zotero');score('margin11')
    elif cmd=='coordinates':
        import cloner_modes
        budget(3520)
        cloner_modes.normalized('hold')
        score('align');score('exactmap')
    elif cmd=='selector':
        os.environ['PF_TEST']=str(DATA/'release-test.html')
        budget(4050)
        subprocess.run(['node',HERE/'hypo_trial.mjs','hold'],check=True)
        reg.h.grade(False)
    elif cmd=='gamma':
        import gamma_local
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
        budget(3700)
        run.run(['gamma'],'hold')
        for d,_,_ in indexed('hold'):
            done=DATA/'outputs'/cmd/d.name/'run.json'
            if done.exists()and 'pause'in read(done):
                print('honor local rate limit before resuming',flush=True);sys.exit(4)
        score('gamma')
    elif cmd in reg.qa or cmd in ('cloner','fixed','pdfanno','maforn','margin'):
        if cmd in reg.qa:os.environ['PF_TEST']=str(DATA/reg.qa[cmd])
        for d,_,_ in indexed('hold'):
            if not (DATA/'outputs'/cmd/d.name/'run.json').is_file():
                budget(3700 if cmd in reg.qa or cmd=='pdfanno'else 3180)
                run.run([cmd],'hold',re.escape(d.name))
        score(cmd)
        if cmd=='pdfanno':
            import pdfanno_text as t
            t.inspect('hold')
    else:raise ValueError('Unknown method')
if __name__=='__main__':launch(sys.argv[1])
