"""Isolated invocation, no installed program or data search. Only the
designated pair directory and the versioned CLI are mounted read-only."""
from draught_source import *
from suni_cli import D,folder
import subprocess,re,hashlib,os,time
import shutil
image='ubuntu@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09'
cli='/app/sunipdf-cli'
intro=[cli,'revision-transfer']
def bind(dir):
    assert set(t.name for t in (folder/'bin').iterdir())==set(D)
    assert all(not (folder/'bin'/k).is_symlink() and sig(folder/'bin'/k)==v for k,v in D.items())
    assert dir.resolve().is_relative_to(base.resolve()) and not dir.is_symlink()
    assert all(f.is_file()and not f.is_symlink()and f.name in ['old.pdf','new.pdf']for f in dir.iterdir())
    return ['docker','run','--rm','-i','--pull','never','--network','none','--user','65534:65534','--cap-drop','ALL',
        '--read-only','--security-opt','no-new-privileges','--pids-limit','32','--memory','464m','--cpus','1',
        '--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=96m','--env','HOME=/tmp','--env','LD_LIBRARY_PATH=/app',
        '--mount','type=bind,source='+str(folder/'bin')+',target=/app,readonly',
        '--mount','type=bind,source='+str(dir)+',target=/doc,readonly',image]
def invoke(dir,args,recipe=b''):
    return subprocess.run(bind(dir)+args,timeout=150,input=recipe,capture_output=True,check=False)
def inspect(dir,pairs):
    pages=','.join('%d:%d'%(a+1,b+1)for a,b in pairs)
    proc=invoke(dir,intro+['inspect','/doc/old.pdf','/doc/new.pdf','--pages',pages])
    if not proc.stdout.startswith(b'{'):raise ValueError((proc.returncode,proc.stderr[:200],proc.stdout[:200]))
    rec=json.loads(proc.stdout)
    return proc.returncode,rec
if __name__=='__main__':
    res,rec=inspect(base/'pilot',[(0,1),(1,0)])
    print(res,rec.keys())
    print(str(rec)[:575])
    def show(z):
        if isinstance(z,dict):
            if 'candidates'in z:
                print(Counter((x['subtype'],x['refusal'])for x in z['candidates']))
            else:
                for v in z.values():show(v)
        if isinstance(z,list):
            for v in z:show(v)
    show(rec)
