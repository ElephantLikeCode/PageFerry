"""Independent diagnostic only. Preserve supplier labels and denominators.
Check if the *original selection* and 24 glyphs on either side are unchanged,
unique across the original and the replacement and do not span pages.
Report disagreements, and no post-hoc replacement of the labelling."""
from rival import *
def plain(doc):
    pages=[]
    for p in doc:
        table=lines(p)
        a='';idx=[]
        for i,(_,line)in enumerate(table):
            for j,(c,_)in enumerate(line):
                v=compact(c)
                a+=v
                idx.extend([[i,j]]*len(v))
        pages.append((a,idx))
    return pages
def find(old,new,ref,w):
    page=ref['source'];at=ref['before']
    s,chars=old[page]
    l=chars.index(at[0]);r=len(chars)-chars[::-1].index(at[-1])
    if l<w or len(s)-r<w:return
    fragment=s[l-w:r+w]
    for table in [old,new]:
        occ=[(i,m.start())for i,(txt,_)in enumerate(table)for m in re.finditer('(?='+re.escape(fragment)+')',txt)]
        if len(occ)!=1:return
    p,n=occ[0]
    pts=new[p][1][n+w:n+w+r-l]
    return p,[v for j,v in enumerate(pts)if j==0 or pts[j-1]!=v]
def main():
    from grade import fp
    out=[]
    for k,vs in editions.items():
        folder=pairs/('pa'+k.split('.')[0])
        book=read(folder/'truth.json')
        rows={t:{x['id'].split('/')[1]:x for x in read(DATA/'scores'/(folder.name+'-'+t+'.json'))['rows'] if x['method']==t}for t in ('pf052','pf054','pf057','pf058','gamma','zotero','pdfanno','cloner','margin','maforn','fixed','margin11')}
        with fitz.open(folder/'old.pdf')as a,fitz.open(folder/'new.pdf')as b:
            A,B=plain(a),plain(b)
            for name,ref in book.items():
                r=find(A,B,ref,24)
                tag='normal'if ref['page']is not None else'broken'
                rec=dict(id=folder.name+'/'+name,tag=tag,evidence=bool(r))
                if r:
                    key=fp(*r)
                    rec.update(agrees=key==rows['pf052'][name]['truth'],results={t:'agrees' if row[name]['pred']==key else'missing'if not row[name]['pred']else'diff'for t,row in rows.items()})
                out.append(rec)
    dump(DATA/'semantic-context.json',out)
    for tag in ['normal','broken']:
        g=[q for q in out if q['tag']==tag]
        print(tag,len(g),sum(q['evidence']for q in g),sum(q.get('agrees',False)for q in g))
        for lab in ['pf052','pf054','pf057','pf058','gamma','pdfanno','zotero','margin']:
            print(lab,Counter(q['results'][lab]for q in g if q['evidence']))
if __name__=='__main__':main()
