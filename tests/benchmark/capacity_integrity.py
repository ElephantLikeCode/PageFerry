"""Re-open complete public library manuals independently of placement scoring.
Audit every extracted body, page box, rotation, destination and outline.
Counts only. Mismatches are diagnostic, not by themselves evidence of damage.
"""
from run import *
import json
def inspect(path):
    pages=[]
    with fitz.open(path)as doc:
        for p in doc:
            links=[]
            for v in p.get_links():
                fields={a:str(b)for a,b in v.items()if a not in ('xref','id')}
                links.append(json.dumps(fields,sort_keys=True))
            data=p.get_text()
            pages.append({'text':digest(data),'compact':digest(re.sub(r'\s+','',data)),
               'boxes':(p.rotation,list(p.mediabox),list(p.cropbox)),
               'links':digest(json.dumps(sorted(links))),'linkN':len(links)})
            if p.number%125==0:fitz.TOOLS.store_shrink(90)
        return pages,doc.get_toc()
def main():
    (d,files,sigs),=available('full')
    original,toc=inspect(files[1])
    store=DATA/'capacity-integrity.json'
    result=read(store)if store.exists()else {}
    for method in sys.argv[1:]:
        root=DATA/'outputs'/method/d.name
        run=read(root/'run.json')
        assert run['input_sha256']==sigs
        if not (root/'raw.pdf').exists()or not run.get('ok'):continue
        key=sha(root/'raw.pdf')
        if method in result and result[method]['file']==key:continue
        if 'raw.pdf'in run.get('out',{}):assert key==run['out']['raw.pdf']
        after,t=inspect(root/'raw.pdf')
        counts={a:sum(x[a]==y[a]for x,y in zip(original,after))for a in original[0]}
        summary=dict(pages=len(after),original=len(original),file=key,table=t==toc,same=counts,
                     links=sum(p['linkN']for p in after))
        print(method,summary,flush=True)
        result[method]=summary
        save(store,result)
if __name__=='__main__':main()
