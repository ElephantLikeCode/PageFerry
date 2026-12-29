"""A separate tolerance check for PDFAnno. A text + page match can
be correct as a string but is insufficient for a transferable highlight."""
from grade import *
def inspect(split):
    out={};status=Counter()
    for d,files,sig in available(split):
        rows=folder/(d.name+'-pdfanno.json')
        if not rows.exists():continue
        val=read(rows)
        results={q['id'].split('/')[1]:q for q in val['rows']if q['method']=='pdfanno'}
        if val['state']!='ok':continue
        item=DATA/'outputs/pdfanno'/d.name/'positions.json'
        assert read(item.parent/'run.json')['input_sha256']==sig
        truth=read(d/'truth.json')
        with fitz.open(files[1])as doc:
            cache={}
            for z in read(item)['results']:
                key=annotation_key(z['old_anchor'].get('note')or'')
                if key not in results:continue
                t=truth[key];row=results[key];dest=z.get('new_anchor')
                if not dest:continue
                label=row['id']
                nonempty=bool(dest.get('quads'))
                same_text=False
                pg=t['page']
                if pg is not None and dest.get('page_index')==pg:
                    if pg not in cache:cache[pg]=lines(doc[pg])
                    same_text=compact(dest.get('matched_text')or'')==compact(at(cache[pg],t['after']))
                out[label]=dict(no_geom=not nonempty,page_text=same_text)
                status['total']+=1
                status['no_geom']+=int(not nonempty)
                status['any_text']+=int(same_text)
                status['no_geom_text']+=int(not nonempty and same_text)
    dump(DATA/('pdfanno-'+split+'.json'),out)
    print(split,dict(status))
if __name__=='__main__':
    for g in sys.argv[1:]:inspect(g)
