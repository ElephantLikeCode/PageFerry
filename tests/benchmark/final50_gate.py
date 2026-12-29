"""Driver for the separate last fifty papers. Locking and geometry are the
same as in the 16-paper follow-up. Only paper IDs 100..149 can enter here.
Use PF_LAB=local/round05/final50. No changes to original ledger scripts.
"""
import os,re,sys,subprocess,runpy
from pathlib import Path
import run
from run import DATA,sha,read,HERE
assert DATA.name=='final50'
def indexed(split,limit=''):
    assert split=='hold'
    f=DATA/'before.json';a=read(f)
    assert a['sample']==sha(DATA/'chosen.json')
    for name,index in a['books'].items():
        assert re.fullmatch('ar1[0-4][0-9]',name)and index['order']==int(name[2:])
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
    import final50_freeze as reg
    reg.freeze()
    if cmd=='register':return
    import grade
    def score(tag):
        group=grade.collect('hold',[tag],True)
        plan=read(DATA/'registration.json')
        count=sum(read(DATA/'pairs'/name/'lock.json')['n']for name in plan['books'])
        assert len(group)==count*len(grade.outputs(tag))
        grade.brief(group)
    if cmd in reg.qa:
        os.environ['PF_TEST']=str(DATA/reg.qa[cmd])
        for d,files,sigs in indexed('hold'):
            if not (DATA/'outputs'/cmd/d.name/'run.json').is_file():
                subprocess.run([sys.executable,HERE/'ramcheck.py','3590','8800'],stdout=subprocess.DEVNULL,check=True)
                run.run([cmd],'hold',re.escape(d.name))
        score(cmd)
    elif cmd=='strict':
        import gamma_limit as s
        s.work(s.lock())
    elif cmd=='engines':
        import zotero_engine as z
        z.run_group('hold')
        score('zotero');score('margin11')
    elif cmd=='exactmap':
        import cloner_modes as c
        c.normalized('hold');score(cmd)
    elif cmd=='selector':
        os.environ['PF_TEST']=str(DATA/'release-test.html')
        subprocess.run(['node',HERE/'hypo_trial.mjs','hold'],check=True)
        reg.h.grade(False)
    elif cmd=='ledger':
        import final50_ledger
        final50_ledger.inspect('--partial'in sys.argv)
    elif cmd in ['gamma','maforn','margin','cloner','align','fixed','pdfanno']:
        run.run([cmd],'hold')
        for d,files,sigs in indexed('hold'):
            done=DATA/'outputs'/cmd/d.name/'run.json'
            if done.exists()and 'pause'in read(done):
                print('pausing on reported server throttle, resolve before resuming',flush=True)
                sys.exit(4)
        score(cmd)
        if cmd=='pdfanno':
            import pdfanno_text as t
            t.inspect('hold')
    else:raise ValueError('Unknown method')
if __name__=='__main__':launch(sys.argv[1])
