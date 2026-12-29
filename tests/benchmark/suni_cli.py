"""Check and unpack just the CLI and renderer. Never install a package."""
from suni_pkg import members,folder,hashlib
D={'sunipdf-cli':'13d9e8ad0e7ce3f1f09c561af62e5d50721452268ad00c90ac2ecf8196e5cac5',
   'libpdfium.so':'f728930966f503652b92acc89b9374a2eeca00ce42e26dccd3e4b5c5161b2d64'}
def install():
    out=folder/'bin'
    out.mkdir(exist_ok=True)
    assert not out.is_symlink()and out.resolve().parent==folder.resolve()
    for _,name,data in members():
        k=name.split('/')[-1]
        if k not in D or name!='./usr/lib/sunipdf/'+k:continue
        assert hashlib.sha256(data).hexdigest()==D[k]
        t=out/k
        if not t.exists():
            with t.open('xb')as w:w.write(data)
        assert not t.is_symlink()and hashlib.sha256(t.read_bytes()).hexdigest()==D[k]
    assert set(x.name for x in out.iterdir())==set(D)
    print('checked SuniPDF 0.94.0 + PDFium')
if __name__=='__main__':install()
