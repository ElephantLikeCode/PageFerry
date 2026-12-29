"""Distinguish actual page changes from renderer differences around objects.
Run only on hash-verified copies already in the local lab. All modifications
are to unsaved temporary in-memory documents. No PDF or screenshots saved.
"""
from run import *
from collections import Counter
import gc
def pixels(page):
    bitmap=page.get_pixmap(matrix=fitz.Matrix(.68,.68),annots=False)
    return digest(bitmap.samples)
def probe(group,tags):
    out=DATA/'isolation';out.mkdir(exist_ok=True)
    rec=out/(group+'.json');info=read(rec)if rec.exists()else {}
    for d,files,sigs in available(group):
        with fitz.open(files[1])as target:
            ref=[pixels(p)for p in target]
            blank=[not list(p.annots()) for p in target]
            assert all(blank)
            for name in tags:
                p=DATA/'outputs'/name/d.name
                if not(p/'run.json').exists():continue
                meta=read(p/'run.json')
                if not (p/'raw.pdf').is_file():continue
                assert meta['input_sha256']==sigs and meta['out']['raw.pdf']==sha(p/'raw.pdf')
                table=info.setdefault(name,{})
                if d.name in table:
                    assert table[d.name]['sha']==meta['out']['raw.pdf']
                    continue
                c=Counter()
                with fitz.open(p/'raw.pdf')as src:
                    assert len(src)==len(ref)
                    for j,page in enumerate(src):
                        hit=pixels(page)!=ref[j]
                        annotated=src.xref_get_key(page.xref,'Annots')[0]!='null'
                        if hit:c['before']+=1
                        if annotated:c['annots']+=1
                        if not annotated and hit:c['bare']+=1
                        if src[j].read_contents()!=target[j].read_contents():c['streams']+=1
                        if annotated:src.xref_set_key(page.xref,'Annots','null')
                    data=src.tobytes(garbage=0,deflate=False,no_new_id=True)
                with fitz.open(stream=data,filetype='pdf')as clean:
                    for j,page in enumerate(clean):
                        assert not list(page.annots())
                        if ref[j]!=pixels(page):c['after']+=1
                del data
                table[d.name]=dict(sha=meta['out']['raw.pdf'],pages=len(ref),stats=dict(c))
                save(rec,info)
                gc.collect();fitz.TOOLS.store_shrink(95)
        print(d.name,flush=True)
    for k,rows in info.items():print(k,len(rows),sum(x['pages']for x in rows.values()),sum((Counter(x['stats'])for x in rows.values()),Counter()))
if __name__=='__main__':probe(sys.argv[1],sys.argv[2].split(','))
