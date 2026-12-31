"""Recreate a sealed build directory without running any package, network or shell command.
Then install the pinned dependencies, build, and invoke this tool with --verify.
Only release sources and the eight fictional demo inputs are staged.
"""
import argparse,json,hashlib,re
from pathlib import Path
folder=Path(__file__).resolve().parent
root=folder.parent.parent
history=json.loads((folder/'editions.json').read_bytes())
def digest(b):return hashlib.sha256(b).hexdigest()
def require(value,where):
    if not value:raise ValueError("Mismatch at "+str(where))
def read(k):
    require(re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9/_.-]*',k) and '..' not in k,k)
    f=(root/k).resolve()
    require(root in f.parents,k)
    return f.read_bytes()
def materialize(ver,start=None):
    records=history['layers']
    order=history['order']
    start=start or root
    require(ver in order,ver)
    data={}
    for k,v in records[order[0]]['sources'].items():
        f=(start/k).resolve()
        require(start in f.parents,k)
        # Reproduce the two original manifests, including the historical
        # npm scripts. Keep checking both against their recorded hashes.
        if start == root and k in {'moon.mod', 'package.json'}:
            f = folder / 'fixtures' / (k + '.0.9.9.txt')
        val=f.read_bytes().replace(b'\r\n',b'\n')
        require(digest(val)==v,k)
        data[k]=val
    for name in order:
        record=records[name]
        for path,x in record['patch'].items():
            prior=data.get(path)
            require((digest(prior)if prior is not None else None)==x['input'],path)
            if x['output'] is None:
                del data[path]
                continue
            lines=(prior or b'').decode('utf8').splitlines(True)
            for i,j,repl in reversed(x['replace']):
                require(0<=i<=j<=len(lines),path)
                lines[i:j]=repl
            data[path]=''.join(lines).encode()
        require({k:digest(v)for k,v in data.items()}==record['sources'],name)
        if name==ver:break
    for k,sig in history['examples'].items():
        value=read(k)
        require(sig==digest(value),k)
        data[k]=value
    return data
def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("version",choices=history['order'])
    ap.add_argument("--verify",action='store_true')
    args=ap.parse_args()
    name=args.version
    parent=root/'local'
    dest=parent/('edition-'+name)
    require(parent.resolve().parent==root and dest.resolve().parent==parent,dest)
    if args.verify:
        for filename,field in [('qa/test.html','test'),('dist/PageFerry.html','standalone')]:
            h=digest((dest/filename).read_bytes())
            require(h==history['layers'][name][field],field)
            print(name,field,h)
    else:
        if dest.exists():raise SystemExit("Existing build directory preserved. Use a new source checkout for another run.")
        data=materialize(name)
        dest.mkdir(parents=True)
        for key,v in data.items():
            f=dest/key
            require(re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9/_.-]*',key)and'..'not in key and dest in f.resolve().parents,key)
            f.parent.mkdir(exist_ok=True,parents=True)
            with f.open('xb')as target:target.write(v)
        print(name,len(data),'files',dest.relative_to(root))
if __name__=='__main__':main()
