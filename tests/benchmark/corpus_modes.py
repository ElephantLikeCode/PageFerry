"""Sensitivity to Cloner's automatic page-coordinate policy on the existing corpus.
Run in addition to, never in place of, the original content-aware run.
"""
from cloner_modes import normalized,script
from run import *
from ledger_full import splits
groups=splits+['manuals','manualneg']
out=DATA/'cloner-control'/'corpus.json'
def verify():
    manifest=dict(scripts={n:sha(HERE/n)for n in ['cloner_modes.py','corpus_modes.py','grade.py','native_pairs.py']},
        pinned=sha(DATA/'confirm-lock.json'),items={})
    for g in groups:
        for d,fs,s in available(g):
            m=read(d/'lock.json')
            assert sha(d/'truth.json')==m['gold']
            with fitz.open(fs[1])as pdf:
                annots=sum(len(list(p.annots()))for p in pdf)
            manifest['items'][d.name]=[g,*s,m['gold'],m['n'],annots]
    if out.exists():assert read(out)==manifest
    else:save(out,manifest)
    print(len(manifest['items']),sum(r[-1]for r in manifest['items'].values()),sha(out))
def measure(g):
    assert g in groups
    manifest=read(out)
    assert all(sha(HERE/k)==v for k,v in manifest['scripts'].items())
    for d,files,sigs in available(g):
        retained=manifest['items'][d.name]
        assert sigs==retained[1:3]and retained[0]==g and not retained[-1]
    normalized(g)
    subprocess.run([sys.executable,HERE/'grade.py',g,'align,exactmap','--force'],check=True)
if __name__=='__main__':
    if not sys.argv[1:]:verify()
    else:measure(sys.argv[1])
