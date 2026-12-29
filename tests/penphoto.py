"""Independent inspection of pen paths, pen lifts, comments and appearance."""
from pathlib import Path
import fitz,sys,hashlib
import progressive
base=Path("qa/penphoto")
def save(doc,name):
    (base/(name+".pdf")).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
def build():
    base.mkdir(parents=True,exist_ok=True)
    progressive.build()
    for kind in ("normal","cover","copy","remote","note","crop","rotation","stamp","shift","coarse","clone"):
        (base/(kind+".pdf")).write_bytes((progressive.folder/(kind+".pdf")).read_bytes())
    for kind in ("mixed","pen","twin-source","duplicate-source","edge-pen"):
        with fitz.open(progressive.folder/"old.pdf")as d:
            p=d[0]
            if kind!="mixed":
                for a in list(p.annots()):p.delete_annot(a)
            for n in range(6):
                x=6. if kind=="edge-pen" else 105.+n*4
                y=197.+n*43
                a=p.add_ink_annot([[(x-9,y+12),(x+35,y),(x+44,y+8)],[(x+21,y-8),(x+25,y+16)]])
                a.set_colors(stroke=(0.13,0.36,0.62));a.set_border(width=1.5+n*.125)
                a.set_info(content="Pen %d"%n,title="Handwriting")
                a.update()
            if kind in ("twin-source","duplicate-source"):
                with fitz.open(base/("normal.pdf"if kind=="twin-source"else"copy.pdf"))as duplicate:
                    d.insert_pdf(duplicate)
            save(d,kind)
    for tag in ("both","reverse","edit-twin","with-pen","move-stroke"):
        with fitz.open(base/"normal.pdf")as d:
            if tag=="with-pen":
                p=d[0]
                a=p.add_ink_annot([[(50,200),(221,170)]])
                a.set_info(content="Ink already here");a.update()
            elif tag=="move-stroke":
                # Almost invisible change to the original paint transform.
                with fitz.open(base/"copy.pdf")as r:
                    x=r[0].get_contents()[0];s=r.xref_stream(x)
                    new=s.replace(b" 0 0 cm",b" 0 0.00001 cm")
                    assert s!=new
                    r.update_stream(x,new);save(r,tag)
                    continue
            else:
                with fitz.open(base/("remote.pdf"if tag=="edit-twin"else"copy.pdf"))as extra:
                    d.insert_pdf(extra,start_at=0 if tag=="reverse"else -1)
            save(d,tag)
def annot_map(doc):
    def normalize(m):
        coords=m.vertices
        if m.type[1]=="Highlight":coords=[coords]
        shape=tuple(tuple((round(x,3),round(y,3))for x,y in v)for v in coords)
        return (m.type[1],m.info['title'],shape,tuple(round(z,4)for z in m.colors['stroke']),round(m.border['width'],3)if m.type[1]=='Ink'else None)
    result={}
    for page in doc:
        for m in page.annots():
            key=m.info['content'];assert key not in result
            result[key]=normalize(m)
    return result
def check():
    total=0
    for kind,n in [('pen',6),('mixed',11)]:
        for target,dest in [('copy',0),('normal',0),('cover',1)]:
            path=base/(kind+"-"+target+"-out.pdf")
            with fitz.open(base/(kind+'.pdf'))as old,fitz.open(base/(target+'.pdf'))as new,fitz.open(path)as doc:
                assert len(doc)==len(new)
                values=annot_map(doc)
                assert values==annot_map(old) and len(values)==n
                for idx,p in enumerate(doc):
                    assert p.get_pixmap(annots=False).samples==new[idx].get_pixmap(annots=False).samples
                    assert len(list(p.annots()))==(n if idx==dest else 0)
                assert doc[dest].get_pixmap().samples!=new[dest].get_pixmap().samples
                if target=='copy':
                    whole=old[0].get_pixmap().samples==doc[dest].get_pixmap().samples
                    print(kind,'full appearance',whole)
                    if kind=='pen' or '--require-appearance' in sys.argv:assert whole
                    for part in (old,doc):
                        p=part[0]
                        for annotation in list(p.annots()):
                            if annotation.type[1]=='Highlight':p.delete_annot(annotation)
                    assert old[0].get_pixmap().samples==doc[dest].get_pixmap().samples
                total+=n
    print('Checked',total,'complete annotations in six positive runs, no changes outside the annotation layer')
if __name__=='__main__': check() if '--check'in sys.argv else build()
