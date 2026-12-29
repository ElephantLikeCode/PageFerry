"""Find real cross-page targets without using any transfer engine."""
from gold import *
def search(book,phrase):
    q=compact(phrase)
    anchor=8
    if len(q)<2*anchor:return []
    matches={}
    def subsets(raw,loc,glyphs,offset,length):
        if (offset and loc[offset-1]==loc[offset])or (offset+length<len(raw)and loc[offset+length-1]==loc[offset+length]):return None
        return [list(pt)for pt in glyphs[loc[offset]:loc[offset+length-1]+1]]
    for p in range(len(book.sheets)-1):
        (sources,ga),(targets,gb)=book.sheets[p:p+2]
        for sa,ia in sources:
            l=sa.find(q[:anchor])
            while l!=-1:
                for sb,ib in targets:
                    r=sb.find(q[-anchor:])
                    while r!=-1:
                        end=r+anchor
                        # Enumerate all exact splits, including earlier/later
                        # table or header lines. Reject ambiguity on either side.
                        front=anchor
                        while front<len(q)-anchor and l+front<len(sa) and sa[l+front]==q[front]:front+=1
                        back=anchor
                        while back<len(q)-anchor and end>back and sb[end-back-1]==q[-back-1]:back+=1
                        for cut in range(len(q)-back,front+1):
                            a=subsets(sa,ia,ga,l,cut)
                            b=subsets(sb,ib,gb,end-len(q)+cut,len(q)-cut)
                            if not a or not b:continue
                            pair=[dict(page=p,pts=a),dict(page=p+1,pts=b)]
                            key=(p,tuple(a[0]),tuple(a[-1]),tuple(b[0]),tuple(b[-1]))
                            matches[key]=pair
                            if len(matches)>1:return list(matches.values())
                        r=sb.find(q[-anchor:],r+1)
                l=sa.find(q[:anchor],l+1)
    return list(matches.values())
def controls(i,k,a):
    root=pairs/('seam%02d'%i)
    if (root/'lock.json').is_file():return read(root/'lock.json')
    root.mkdir(parents=True,exist_ok=True)
    paths=[pdfpath(k,v) for v in ['1','2']]
    count=Counter()
    choices=[]
    old,new=fitz.open(),fitz.open()
    try:
        for target,path in zip([old,new],paths):
            with fitz.open(path)as src:target.insert_pdf(src,annots=False,widgets=False,links=False)
        A=Book(old);B=Book(new)
        src=set(a['1']);dst=set(a['2'])
        xy=[(x,y)for x,y in a['alignment'] if x in src and y in dst]
        nx,ny=Counter(x for x,y in xy),Counter(y for x,y in xy)
        omit=set(a['skipped_alignment_indices'])
        manual={tuple(z) for p in ('manual_alignment_paragraph_alignment','manual_alignment_top_k')for z in a[p]}
        for x,y in sorted(xy,key=lambda z:order(z[0])):
            s,t=a['1'][x],a['2'][y]
            if nx[x]!=1 or ny[y]!=1 or x in omit or y in omit:
                count['excluded_link']+=1;continue
            if re.search(r'\[(?:MATH|CITATION|REF|EQUATION)\]',s+t) or min(sum(c.isalnum()for c in v)for v in (s,t))<24:
                count['excluded_text']+=1;continue
            u=A.anchor(s)
            if isinstance(u,str)or not A.check(u):count['unavailable_source']+=1;continue
            if B.anchor(t)!='unmapped':count['single_page']+=1;continue
            hits=search(B,t)
            if not hits:count['unresolved']+=1;continue
            if len(hits)>1:count['ambiguous']+=1;continue
            if not all(B.check(z)for z in hits[0]):count['geometry']+=1;continue
            choices.append((x,y,u,hits[0],compact(s)==compact(t),(x,y)in manual))
            count['eligible']+=1
        assert sum(count.values())==len(xy)
        meta=dict(edition=k,personal=False,group='edition',origin='ar%02d'%i,split='crosspaper',original=[sha(p)for p in paths],pages=[len(old),len(new)],n=int(bool(choices)),flow=dict(count))
        truth={}
        if choices:
            x,y,u,targets,same,byhand=choices[0]
            p=u['page'];page=old[p]
            ann=page.add_highlight_annot(boxes(A.text[p],u['pts']))
            ann.set_info(title='Reader',content='case-0001')
            old.xref_set_key(ann.xref,'NM',fitz.get_pdf_str('seam-0001'))
            ann.update()
            h,v=targets
            truth['case-0001']=dict(kind='same'if same else 'revised',source=p,page=h['page'],before=u['pts'],after=h['pts'],tail=v,
                literal=same,manual=byhand,alignment=[x,y])
            for f,doc in zip(['old.pdf','new.pdf'],[old,new]):
                (root/f).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
            meta['input_sha256']=[sha(root/f)for f in ('old.pdf','new.pdf')]
            with fitz.open(root/'old.pdf')as doc:
                a0=doc[p];z,=list(a0.annots())
                assert points_in(lines(a0),rects(z))==u['pts']
            with fitz.open(root/'new.pdf')as doc:
                assert [lines(p)for p in doc]==B.text
        dump(root/'truth.json',truth)
        meta['gold']=sha(root/'truth.json')
        dump(root/'lock.json',meta)
        return meta
    finally:old.close();new.close()
if __name__=='__main__':
    a=table()
    log=[]
    for i,k in enumerate(sorted(a,key=order)[:36]):
        if not all(pdfpath(k,v).exists()for v in ('1','2')):continue
        log.append(controls(i,k,a[k]))
        print(i,log[-1]['n'],flush=True)
    print(len(log),sum(x['n']for x in log),sum((Counter(x['flow'])for x in log),Counter()))
