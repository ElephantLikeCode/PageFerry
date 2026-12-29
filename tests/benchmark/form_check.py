"""Widget structure and file prefix. These checks cannot validate signatures."""
from forms import fields
from run import available,DATA,read,save,sha
from collections import Counter
import fitz
def scan():
    details={}
    for d,fs,hashes in available('forms'):
        new=fs[1]
        orig=new.read_bytes()
        with fitz.open(new)as book:
            old=Counter(fields(book))
            lines=[p.get_text()for p in book]
            dimensions=[(tuple(p.mediabox),tuple(p.cropbox),p.rotation)for p in book]
            root=book.pdf_catalog()
            px=book.xref_get_key(root,'Perms')[0]!='null'
        for tool,path in [('gamma','raw'),('gamma_all','suggested'),('fixed','raw'),('cloner','raw'),('maforn','raw')]:
            target=DATA/'outputs'/tool.split('_')[0]/d.name/(path+'.pdf')
            info=details.setdefault(tool,{}).setdefault(d.name,dict(files=1,original_fields=old.total(),perm_marker=int(px)))
            if not target.is_file():info['no_file']=1;continue
            out=target.read_bytes()
            info.update(prefix=int(out.startswith(orig)),original=int(orig==out))
            with fitz.open(target)as v:
                got=Counter(fields(v))
                info.update(same_widgets=int(got==old),new_fields=got.total(),missing=(old-got).total(),added=(got-old).total(),same_text=int([p.get_text()for p in v]==lines),same_boxes=int([(tuple(p.mediabox),tuple(p.cropbox),p.rotation)for p in v]==dimensions),perm_after=int(v.xref_get_key(v.pdf_catalog(),'Perms')[0]!='null'))
    for tool,info in details.items():
        total=Counter()
        for row in info.values(): total.update(row)
        print(tool,dict(total))
    save(DATA/'form-integrity.json',details)
if __name__=='__main__':scan()
