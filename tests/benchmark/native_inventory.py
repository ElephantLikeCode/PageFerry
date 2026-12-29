"""Structural summary of public annotations only. No text is printed."""
from run import *
from discussion import paths,allowed
from collections import defaultdict
import gc
def eligible():
    data=read(paths('attachments.json'))
    assert len(data)==31
    for k,m in sorted(data.items()):
        assert allowed(m['url'])and re.fullmatch('rf[a-f0-9]{12}',k)and not m.get('duplicate')
        target=paths(k+'.pdf')
        assert not target.is_symlink()and sha(target)==m['sha']
        if not (sum(m['objects'].values())+m['replies']):continue
        yield k,m,target
def inventory():
    tally=Counter();layouts=Counter();edges=Counter();shapes=Counter();fields=defaultdict(Counter)
    bytype=Counter();docs=pages=0
    for k,m,f in eligible():
        with fitz.open(f)as doc:
            docs+=1;pages+=len(doc)
            xrefs={z.xref:(z.type[1],p.number)for p in doc for z in p.annots()}
            for p in doc:
                for a in p.annots():
                    root=a.irt_xref
                    kind=a.type[1]
                    bytype[kind]+=1
                    label=kind+('R'if root else '')
                    tally[label]+=1
                    fields[label].update(doc.xref_get_keys(a.xref))
                    rect=a.rect
                    if root:
                        parent,pg=xrefs.get(root,('?',-1))
                        edges[parent,kind,doc.xref_get_key(a.xref,'RT')[1]in('/Group','Group'),pg==p.number]+=1
                    if kind in ('Text','Caret','FreeText'):
                        shapes[label,round(rect.width),round(rect.height)]+=1
                        layouts[label,a.flags,doc.xref_get_key(a.xref,'AP')[0]!='null',bool(p.rect.contains(rect)),p.rotation]+=1
        gc.collect();fitz.TOOLS.store_shrink(90)
    print('docs',docs,pages,'marks',sum(tally.values()),dict(tally))
    print('edges',dict(edges))
    print('sizes',shapes.most_common(14))
    print('layouts',layouts.most_common(15))
    for k,v in fields.items():
        print(k,' '.join(s+'='+str(n)for s,n in sorted(v.items())if s in 'MK IRT RT C NM AP F A AA RC FS IT DA Popup P Contents State StateModel Name Open CA OC Subj BS'.split()))
if __name__=='__main__':inventory()
