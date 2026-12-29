"""Let the comparison system author a complete input family itself."""
from drawing_stage import *
from suni_pair import invoke
import sys
# One invocation per book. Use temporary files only inside the sandbox.
# There are no shell arguments derived from document text, PDF fields or paths.
program="""set -eu
file=/doc/old.pdf
for i in $(seq 1 "$1"); do
  /app/sunipdf-cli annotate "$file" --page "$i" --kind square --rect 93,105,158,145 --width 1.5 --author Red --color BE2842 --overwrite --out /tmp/a.pdf >&2
  /app/sunipdf-cli annotate /tmp/a.pdf --page "$i" --kind circle --rect 245,221,319,267 --width 2 --author Green --color 188452 --overwrite --out /tmp/b.pdf >&2
  /app/sunipdf-cli annotate /tmp/b.pdf --page "$i" --kind line --rect 331,312,399,364 --width 1 --author Blue --color 2B21BC --overwrite --out /tmp/a.pdf >&2
  /app/sunipdf-cli annotate /tmp/a.pdf --page "$i" --kind arrow --rect 133,390,188,439 --width 1.5 --author Violet --color 7A1A83 --overwrite --out /tmp/b.pdf >&2
  file=/tmp/b.pdf
done
cat /tmp/b.pdf"""
def make(key):
    assert key in keys()
    src=base/'generation'/key
    out=base/'books'/key
    count=len(keys()[key])
    f=out/'native.pdf'
    assert sig(src/'old.pdf')==sig(out/'clean.pdf')
    if not f.exists():
        assert not list((base/'results').glob('**/run.json'))
        run=invoke(src,['/bin/sh','-ec',program,'sh',str(count)])
        if run.returncode or not run.stdout.startswith(b'%PDF-'):
            print(run.returncode,run.stderr[-600:]);raise ValueError(key)
        fix(f,run.stdout)
    with fitz.open(f)as d:
        assert len(d)==count and all(sum(1 for a in p.annots())==4 for p in d)
        print(key,count*4,sig(f),flush=True)
if __name__=='__main__':
    pinned()
    for name in keys():
        if 'first'in sys.argv and name!='set01':continue
        make(name)
