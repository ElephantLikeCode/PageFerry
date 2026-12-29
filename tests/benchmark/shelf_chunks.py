"""Retry transport failure of the position-only reference, without editing
the original source, its seals, existing predictions, or the comparison."""
from shelf_trial import *
code=HERE/'hypo_large.mjs'
before=DATA/'selector/before.json'
def record():
    freeze()
    evidence=dict(original=sha(HERE/'hypo_trial.mjs'),trial=sha(code),lock=sha(before),group='shelf',
       runner=sha(Path(__file__)),issue='Chrome 104857600 byte message limit. Same base64 strings in 4 MiB blocks.')
    f=before.parent/'transport.json'
    if f.exists():assert evidence==read(f)
    else:
        assert not (f.parent/'sh01.json').exists()
        save(f,evidence)
    print(sha(f),flush=True)
if __name__=='__main__':
    record()
    if sys.argv[1]=='register':sys.exit(0)
    os.environ['PF_TEST']=str(DATA/'release-test.html')
    item=before.parent/'sh00.json'
    if sys.argv[1]=='check':
        assert item.exists()
        subprocess.run(['node',code,'reviews','--check'],check=True)
        save(before.parent/'transport-proof.json',dict(reference=sha(item),trial=sha(code),same=True))
    elif sys.argv[1]=='complete':
        proof=read(before.parent/'transport-proof.json')
        assert proof==dict(reference=sha(item),trial=sha(code),same=True)
        subprocess.run(['node',code,'reviews'],check=True)
        h.grade(False)
    else:raise RuntimeError('unknown stage')
