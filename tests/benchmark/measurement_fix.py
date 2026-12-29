"""Correction for a transient name collision in the local evaluation harness.
Keep all initial receipts. Rerun the entire affected Cloner series, even
the unaffected cases. For pdfanno repeat only outputs whose stderr proves
the Python shadowing error. Nothing consults positions or target keys.
"""
from run import *
import tempfile,shutil,statistics,numbers,decimal
import cloner_modes
from pathlib import Path
d=DATA/'measurement-fix'
d.mkdir(exist_ok=True)
def confirm():
    assert numbers.Number and hasattr(statistics,'mean')and not (HERE/'numbers.py').exists()
    log={}
    for folder in (DATA,DATA/'reserve'):
        for path in (folder/'outputs').glob('*/*/run.log'):
            if path.stat().st_size>900000:continue
            if b"module 'numbers' has no attribute" not in path.read_bytes():continue
            rel=path.relative_to(folder/'outputs').as_posix()
            key=('reserve/'if folder!=DATA else'')+rel
            log[key]=sha(path)
    print('stderr',len(log),sorted(log),flush=True)
    return log
def fix_cli():
    assert not (HERE/'numbers.py').exists()
    loader=read(DATA/'cloner-control/corpus.json')
    of=DATA/'cloner-control/corpus.json'
    path=d/'pyneg-original.json'
    if path.is_file():plan=read(path)
    else:
        jobs={}
        for book,files,sigs in available('pyneg'):
            assert loader['items'][book.name][1:3]==sigs
            for tool in cloner_modes.modes:
                dest=DATA/'outputs'/tool/book.name
                r=read(dest/'run.json')
                assert r['input_sha256']==sigs and r['mode']==cloner_modes.modes[tool]
                jobs[tool+'/'+book.name]=dict(ok=r['ok'],receipt=sha(dest/'run.json'),duration=r.get('sec'))
        plan=dict(corpus=sha(of),jobs=jobs)
        save(path,plan)
    assert plan['corpus']==sha(of)
    ledger=d/'pyneg-repeat.json'
    record=read(ledger)if ledger.is_file()else{}
    for book,files,sigs in available('pyneg'):
        for tool,mode in cloner_modes.modes.items():
            id=tool+'/'+book.name
            dest=DATA/'outputs'/id
            now=dest/'run.json'
            if id in record:
                assert record[id]['after']==sha(now)
                continue
            initial=plan['jobs'][id]
            assert sha(now)==initial['receipt']
            copy=d/'original'/id;copy.mkdir(parents=True,exist_ok=True)
            prev=read(now)
            for n in ['run.json',*prev['out']]:
                if not (copy/n).exists():shutil.copyfile(dest/n,copy/n)
                assert sha(copy/n)==sha(dest/n)
            with tempfile.TemporaryDirectory(prefix="again",dir=d)as tmp:
                temp=Path(tmp)
                start=time.monotonic()
                row=dict(tool=tool,mode=mode,key=book.name,input_sha256=sigs)
                try:
                    rc=cloner_modes.execute(files,temp,mode)
                    row.update(ok=rc==0 and (temp/'raw.pdf').exists(),exit=rc)
                except subprocess.TimeoutExpired:row.update(ok=False,error='TimeoutExpired')
                assert sigs==[sha(f)for f in files]
                row.update(sec=round(time.monotonic()-start,2),out={f.name:sha(f)for f in temp.glob('*.pdf')})
                for f in row['out']:shutil.copyfile(temp/f,dest/f)
                assert not (not row['ok']and prev['ok'])
                save(now,row)
            record[id]=dict(before=initial['receipt'],first=initial['ok'],after=sha(now),last=row['ok'],seconds=row['sec'])
            save(ledger,record)
            print(id,initial['ok'],row['ok'],flush=True)
    assert set(record)==set(plan['jobs'])
    subprocess.run([sys.executable,HERE/'grade.py','pyneg','align,exactmap','--force'],check=True)
    print('pairs',len(record),'first',sum(x['first']for x in record.values()),'second',sum(x['last']for x in record.values()))
def fix_anno():
    ledger=d/'pdfanno.json'
    record=read(ledger)if ledger.exists()else{}
    todo=d/'documented-errors.json'
    if not todo.exists():save(todo,confirm())
    plan=read(todo)
    for id,checksum in plan.items():
        tag,book,name=id.split('/')
        assert tag=='pdfanno'and name=='run.log'
        if id in record:continue
        dest=DATA/'outputs'/tag/book;old=dest/'run.json'
        assert checksum==sha(dest/name)
        orig=read(old)
        assert not orig['ok']and orig['error']=='JSONDecodeError'
        copy=d/'original'/tag/book;copy.mkdir(parents=True,exist_ok=True)
        for file in [old,dest/name]:
            if not(copy/file.name).exists():shutil.copyfile(file,copy/file.name)
            assert sha(copy/file.name)==sha(file)
        split=read(DATA/'pairs'/book/'lock.json')['split']
        assert split=='reviewneg'and '--retry'in sys.argv
        run([tag],split,re.escape(book))
        result=read(old)
        assert result['input_sha256']==orig['input_sha256']
        record[id]=dict(before=sha(copy/'run.json'),after=sha(old),ok=result['ok'],seconds=result.get('sec'))
        save(ledger,record)
    assert set(record)==set(plan)
    if plan:
        subprocess.run([sys.executable,HERE/'grade.py','reviewneg','pdfanno','--force'],check=True)
        subprocess.run([sys.executable,HERE/'pdfanno_text.py','reviewneg'],check=True)
if __name__=='__main__':
    if '--cloner'in sys.argv:fix_cli()
    elif '--anno'in sys.argv:fix_anno()
    else:confirm()
