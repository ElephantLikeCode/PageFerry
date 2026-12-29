"""Rebuild the byte equality checker. Requires Zig 0.14.1, the unmodified
jpegsrc.v9f.tar.gz from https://www.ijg.org/files/ and a working directory.
No download step, path discovery or network calls. Use --write to replace
the prebuilt module in this tree, otherwise verify it. The normal Node
build only reads the bundled module and checks its hash.
"""
from pathlib import Path
import argparse,subprocess,base64,hashlib,tarfile,re,os,sys
code=Path(__file__).resolve().parent
PIN='04705c110cb2469caa79fb71fba3d7bf834914706e9641a4589485c1f832565b'
def sha(x):return hashlib.sha256(x).hexdigest()
def config():
    return ('#define HAVE_PROTOTYPES\n#define HAVE_UNSIGNED_CHAR\n#define HAVE_UNSIGNED_SHORT\n'
        '#define HAVE_STDDEF_H\n#define HAVE_STDLIB_H\n').encode('ascii')
def extract(tar,d):
    assert sha(tar.read_bytes())==PIN
    d.mkdir(parents=True,exist_ok=True)
    files={}
    with tarfile.open(tar,'r:gz')as archive:
        for item in archive:
            if not item.isreg()or item.size>1000000:continue
            m=re.fullmatch('jpeg-9f/(j[a-z0-9]+[.][ch]|README|Makefile[.]am)',item.name)
            if m:files[m[1]]=archive.extractfile(item).read()
    lib=files.pop('Makefile.am').decode('latin1').replace('\\\n',' ')
    actual=re.search('^LIBSOURCES\\s*=\\s*(.+)$',lib,re.M)[1].replace('@MEMORYMGR@','jmemnobs').split()
    assert len(actual)==46 and all(re.fullmatch('j[a-z0-9]+[.]c',f)for f in actual)
    files['jconfig.h']=config()
    files['verify.c']=(code/'verify.c').read_bytes().replace(b'\r\n',b'\n')
    for k,data in files.items():
        path=d/k
        assert not path.is_symlink() and path.resolve().parent==d
        if path.exists()and k!='verify.c':assert path.read_bytes()==data
        else:path.write_bytes(data)
    return actual,files['README']
def main():
    args=argparse.ArgumentParser()
    args.add_argument('archive',type=Path)
    args.add_argument('sandbox',type=Path)
    args.add_argument('--zig',default='zig')
    args.add_argument('--write',action='store_true')
    a=args.parse_args()
    dst=a.sandbox.resolve()
    sources,notice=extract(a.archive,dst)
    env=os.environ.copy()
    env['ZIG_GLOBAL_CACHE_DIR']=str(dst/'global')
    env['ZIG_LOCAL_CACHE_DIR']=str(dst/'work')
    version=subprocess.check_output([a.zig,'version'],env=env,timeout=30).strip()
    if version!=b'0.14.1':raise ValueError("Use Zig 0.14.1")
    cmd=[a.zig,'cc','-target','wasm32-wasi','-mexec-model=reactor','-std=c11','-Os','-ffp-contract=off',
         '-ffunction-sections','-fdata-sections','-fno-ident','-fno-unwind-tables',
         '-Wl,--strip-all','-Wl,--gc-sections','-Wl,--export=matches','-Wl,--export=reprint','-Wl,--export=reserve',
         '-Wl,-z,stack-size=524288','-Wl,--max-memory=134217728',
         'verify.c',*sources,'-o','proof.wasm']
    print('Building isolated JPEG comparison',len(sources),'sources',flush=True)
    subprocess.run(cmd,cwd=dst,env=env,check=True,timeout=1000)
    wasm=(dst/'proof.wasm').read_bytes()
    assert wasm.startswith(b'\0asm')and len(wasm)<550000
    print(len(wasm),sha(wasm),flush=True)
    for name,b in [('iy.b64',base64.b64encode(wasm)+b'\n'),('IJG-README.txt',notice)]:
        q=code/name
        if a.write:q.write_bytes(b)
        else:assert q.read_bytes().replace(b'\r\n',b'\n')==b
if __name__=='__main__':main()
