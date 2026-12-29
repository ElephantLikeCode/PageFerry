"""Refined registration. Distinct positions within each book."""
from drawing_stage import *
from suni_pair import invoke
import sys
# One invocation per book. Use temporary files only inside the sandbox.
# There are no shell arguments derived from document text, PDF fields or paths.
program="""set -eu
file=/doc/old.pdf
for i in $(seq 1 "$1"); do
  shx=$(( (7 * (i - 1)) % 9 * 5 - 20 ))
  /app/sunipdf-cli annotate "$file" --page "$i" --kind square --rect "$(( 93 + shx )),105,$(( 158 + shx )),145" --width 1.5 --author Red --color BE2842 --overwrite --out /tmp/a.pdf >&2
  /app/sunipdf-cli annotate /tmp/a.pdf --page "$i" --kind circle --rect "$(( 245 + shx )),221,$(( 319 + shx )),267" --width 2 --author Green --color 188452 --overwrite --out /tmp/b.pdf >&2
  /app/sunipdf-cli annotate /tmp/b.pdf --page "$i" --kind line --rect "$(( 331 + shx )),312,$(( 399 + shx )),364" --width 1 --author Blue --color 2B21BC --overwrite --out /tmp/a.pdf >&2
  /app/sunipdf-cli annotate /tmp/a.pdf --page "$i" --kind arrow --rect "$(( 133 + shx )),390,$(( 188 + shx )),439" --width 1.5 --author Violet --color 7A1A83 --overwrite --out /tmp/b.pdf >&2
  file=/tmp/b.pdf
done
cat /tmp/b.pdf"""

stage2=lab/'distinct'
def positions():
    assert sig(lab/'selection.json')=='cf50f55bf11de004758c3af28c46d6dc9713832d053cc927792d64e764aa750a'
    spec=pinned()
    contract=dict(first=sig(lab/'selection.json'),reason=sig(here/'drawing-identities.md'),code=sig(Path(__file__)),
                  positions={k:[offset(i)for i in range(len(a))]for k,a in keys().items()})
    assert all(len(x)==len(set(x))for x in contract['positions'].values())
    fix(stage2/'prepared.json',contract)
def offset(i):return ((i*7)%9)*5-20

def job_distinct(doc,p,idx):
    w,h=p.rect.width,p.rect.height
    for j in range(12):
        u,v=((.19+.301*(j%3))*w+offset(p.number),(.16+.21*(j//3))*h)
        k=j%6
        x0=u-34;y0=v-16
        x1=u+34;y1=v+16
        box=(x0,y0,x1,y1)
        if k==0:a=p.add_rect_annot(box)
        elif k==1:a=p.add_circle_annot(box)
        elif k in [2,3]:
            a=p.add_line_annot((x0,y1),(x1,y0))
            if k==3:a.set_line_ends(fitz.PDF_ANNOT_LE_NONE,fitz.PDF_ANNOT_LE_OPEN_ARROW)
        elif k==4:a=p.add_polygon_annot([(x0,v),(u-4,y0),(x1,v-6),(x1-8,y1),(x0+15,y1)])
        else:a=p.add_polyline_annot([(x0,y0),(x0+19,y1),(x1-16,y0),(x1,y1)])
        a.set_colors(stroke=([.1,.22,.76],[.85,.14,.12],[.14,.47,.21])[(idx+j)%3])
        a.set_border(width=[1.,1.5,2.][(j+idx)%3])
        a.set_info(title='Unit '+str((idx+j)%5+1),content=('Review %d.%02d'%(idx,j)) if (j+idx+(j//6))%2 else '')
        a.update()
        doc.xref_set_key(a.xref,'NM',fitz.get_pdf_str('plot-%03d-%02d'%(idx,j)))
        doc.xref_set_key(a.xref,'M',fitz.get_pdf_str("D:20260405040000Z"))
        if j>=6:doc.xref_set_key(a.xref,'AP','null')

def material(key,native):
    folder=lab/'books'/key
    ids=keys()[key]
    seed=folder/'clean.pdf'
    out=stage2/key
    f=out/('native.pdf'if native else'conventional.pdf')
    if native:
        pool=lab/'generation'/key
        assert sig(pool/'old.pdf')==sig(seed)
        if not f.exists():
            run=invoke(pool,['/bin/sh','-ec',program,'sh',str(len(ids))])
            if run.returncode or not run.stdout.startswith(b'%PDF-'):
                print(run.returncode,run.stderr[-250:]);raise ValueError(key)
            fix(f,run.stdout)
    else:
        with fitz.open(seed)as d:
            for i,p in enumerate(d):job_distinct(d,p,ids[i])
            fix(f,encode(d))
    seen=[]
    with fitz.open(f)as d:
        assert len(d)==len(ids)
        for i,p in enumerate(d):
            count=0
            for a in p.annots():
                box=a.rect
                assert box in p.rect
                cx=(box.x0+box.x1)/2;cy=(box.y0+box.y1)/2
                assert all(q!=a.type[1]or abs(x-cx)>2.5 or abs(y-cy)>2.5 for q,x,y in seen)
                seen.append((a.type[1],cx,cy))
                count+=1
            assert count==(4 if native else 12)
    print(key,f.stem,len(seen),sig(f),flush=True)
if __name__=='__main__':
    positions()
    for k in keys():
        material(k,'native'in sys.argv)
