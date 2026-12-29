"""Independent fixture author and geometric audit for the offline one-book test.
No student material or network access. Run before and after tests/trybook.mjs.
"""
from pathlib import Path
import csv,sys,math,collections
import fitz
PROOF='--proof' in sys.argv
ROOT=Path('qa/try-proof' if PROOF else 'qa/trybook')
PRIVATE='NOT-FOR-EXPORT-93247'
def make():
    ROOT.mkdir(parents=True,exist_ok=True)
    doc=fitz.open()
    for i,(name,job)in enumerate(zip(['Waves','River','North'],['read the clock','inspect the scale','check the bridge'])):
        p=doc.new_page(width=420,height=600)
        p.insert_text((40,60),name,fontsize=21)
        text=f'Today we {job} before starting the study.'
        p.insert_text((40,112),text,fontsize=12)
        p.insert_text((40,275),'An observation of '+name.lower()+' recorded in December.',fontsize=12)
        p.insert_text((40,490),'Details in the following edition have not been revised.',fontsize=12)
        p.insert_text((40,560),'Edition one     /     '+str(i+1),fontsize=12)
        for j in range(i+1):p.draw_circle((72+40*j,375),13,color=(0.4,0.34,0.12))
    doc.set_metadata({'title':PRIVATE})
    doc.save(ROOT/'bare.pdf')
    with fitz.open(ROOT/'bare.pdf') as other:
        p=other[0];p.add_highlight_annot(p.search_for('clock'))
        p.add_redact_annot((40,50,121,93))
        other.save(ROOT/'cover.pdf')
    for k,word in enumerate(('clock','scale','bridge')):
        p=doc[k]
        p.add_highlight_annot(p.search_for(word))
        p.add_ink_annot([[(60,360+k),(64,391+k),(78,372+k)],[(60,400),(65,403)]])
        p.add_text_annot((188,318),PRIVATE)
        p.add_rect_annot((66,226,174,245))
        if k==0:
            p.add_underline_annot(p.search_for('recorded'))
            p.add_line_annot((92,170),(196,162))
        elif k==1:
            p.add_strikeout_annot(p.search_for('An observation'))
            p.add_polyline_annot([(120,405),(140,410),(147,392)])
        else:
            p.add_squiggly_annot(p.search_for('revised'))
            p.add_polygon_annot([(136,409),(145,450),(156,403)])
            p.add_circle_annot((250,168,313,238))
        for a in p.annots():
            a.set_info(content=PRIVATE,title=PRIVATE)
            a.update()
    doc.save(ROOT/'bundle.pdf')
    doc[1].set_rotation(90)
    doc.save(ROOT/'rotated.pdf')
    doc.close()
    with fitz.open(ROOT/'bare.pdf')as z:
        for i,p in enumerate(z):
            for j in range(8):
                a=p.add_freetext_annot((40,130+j*35,281,154+j*35),PRIVATE,fontsize=10)
                a.set_info(content=PRIVATE,title=PRIVATE)
                a.update()
            sticky=p.add_freetext_annot((40,430,281,456),"Locked sample")
            z.xref_set_key(sticky.xref,"F","708")
        z.save(ROOT/'boxes.pdf')
    print('Synthetic fixture. 3 pages, 19 annotations, 11 types.')
def reader(doc):
    return [(i,a.info['content'],a.type[1],a.vertices if a.vertices else list(a.rect),a.info['title'])
            for i,p in enumerate(doc) for a in p.annots()]
def flatten(a):
    for x in a:
        if isinstance(x,(list,tuple)):yield from flatten(x)
        else:yield float(x)
def same(a,b):
    x,y=list(flatten(a)),list(flatten(b))
    return len(x)==len(y)and all(math.isclose(l,r,abs_tol=.001)for l,r in zip(x,y))
def raw_img(p):
    # Use the same transparent base plane on every page. In RGB mode
    # MuPDF first composites against an opaque background, which can
    # change antialiasing by two levels when it sees a highlight.
    pix=p.get_pixmap(annots=False,alpha=True,matrix=fitz.Matrix(1.5,1.5))
    return pix.width,pix.height,pix.samples
def check():
    with fitz.open(ROOT/'boxes.pdf')as src,fitz.open(ROOT/'boxes-old.pdf')as old,fitz.open(ROOT/'boxes-result.pdf')as out:
        assert len(src)==len(old)==3 and len(out)==4 and not list(out[0].annots())
        assert len(reader(src))==27 and len(reader(old))==len(reader(out))==24
        for i in range(3):
            a,b,c=src[i],old[i],out[i+1]
            assert raw_img(a)==raw_img(b)==raw_img(c)
            for j,(x,y,z)in enumerate(zip(a.annots(),b.annots(),c.annots())):
                assert x.type[1]==y.type[1]==z.type[1]=='FreeText'
                assert same(x.rect,y.rect)and same(y.rect,z.rect)
                assert x.info['content']==PRIVATE
                assert y.info['content']==z.info['content']==f'PF-Q-{8*i+j+1:06d}'
                assert y.info['title']==z.info['title']=='Reader'
                assert y.get_pixmap(alpha=True).samples==z.get_pixmap(alpha=True).samples
        for d in (old,out):
            assert all(PRIVATE not in v for v in d.metadata.values()if v)
            assert all(ident not in d.tobytes(deflate=False,expand=255)for ident in (PRIVATE.encode(),b'Locked sample'))
    print("24 numbered text boxes, 3 locked controls withheld.")
    with fitz.open(ROOT/'bundle.pdf')as source,fitz.open(ROOT/'bundle-old.pdf')as old,fitz.open(ROOT/'bundle-new.pdf')as new,fitz.open(ROOT/'bundle-control.pdf')as ctrl:
        original,practice,blank,copied=map(reader,(source,old,new,ctrl))
        assert len(original)==len(copied)==len(practice)==19 and not blank
        assert len({x[2]for x in practice})==11
        assert len(source)==len(old)==3 and len(new)==len(ctrl)==4
        for i,(a,b,c)in enumerate(zip(original,practice,copied)):
            assert a[0]==b[0]==c[0]and a[2]==b[2]==c[2]
            assert a[1]==a[4]==PRIVATE and b[4]==c[4]=='Reader'
            assert b[1]==c[1]==f'PF-Q-{i+1:06d}'
            # PDF numbers are bottom-left user coordinates. MuPDF presents
            # top-left values. The inserted cover has a different height.
            dy=ctrl[c[0]].rect.height-old[b[0]].rect.height
            moved=[n-(dy if j%2 else 0) for j,n in enumerate(flatten(c[3]))]
            assert same(a[3],b[3])and same(b[3],moved),i
        for doc in [old,new,ctrl]:
            assert PRIVATE not in str(doc.metadata)
            assert not any(PRIVATE in doc.xref_object(k)for k in range(1,doc.xref_length()))
        for i in range(len(source)):
            assert raw_img(source[i])==raw_img(old[i])==raw_img(new[i+1])==raw_img(ctrl[i+1])
    geom=collections.Counter()
    for key,count in [('demo',6),('large',360),('ink',12)]:
      with fitz.open(ROOT/(key+'-old.pdf'))as old,fitz.open(ROOT/(key+'-new.pdf'))as new,fitz.open(ROOT/(key+'-pf.pdf'))as result:
        a=reader(old);b=reader(result)
        assert len(a)==len(b)==count and not reader(new)
        assert len(new)==len(result)==len(old)+1
        by_id={i[1]:i for i in a}
        assert len(by_id)==len(b)==len(set(m[1]for m in b))
        for j,k,t,v,_ in b:
            p,_,u,w,_=by_id[k]
            assert j==p+1 and t==u
            if t in ('Highlight','Underline','StrikeOut','Squiggly'):
                def glyphs(pg,vtx):
                    boxes=[fitz.Quad(vtx[st:st+4]).rect for st in range(0,len(vtx),4)]
                    return [(z['c'],z['bbox']) for block in pg.get_text('rawdict')['blocks'] for line in block.get('lines',[])
                       for span in line['spans'] for z in span['chars'] if z['c'].strip() and
                       any((fitz.Rect(z['bbox']).tl+fitz.Rect(z['bbox']).br)*.5 in bb for bb in boxes)]
                g=glyphs(old[p],w)
                assert g and g==glyphs(result[j],v),(p,k)
                geom['glyph']+=1
            elif t=='Text':
                assert same(v[:2],w[:2]);geom['note']+=1
            else:
                assert same(v,w);geom['geometry']+=1
        for i in range(len(result)):assert raw_img(new[i])==raw_img(result[i])
    modes=['same','insert','order','mixed','raster']
    if PROOF:
        modes.append('inset')
    for mode,n in [('insert',24),('summary',2*len(modes))]:
        with open(ROOT/('practice-'+mode+'.csv'),'r',encoding='utf-8-sig',newline='')as f:
            data=list(csv.reader(f))
            assert len(data)==n+1,(mode,len(data))
            assert all(len(x)==len(data[0])for x in data)
            assert not any(i.startswith(('=','+','-','@'))for row in data for i in row)
        if mode=='insert':
            assert all(k[0]==mode and k[2].startswith('PF-Q-')for k in data[1:])
            assert collections.Counter(k[8]for k in data[1:])=={'位置吻合':12,'位置有偏差':6,'没有带走':6}
        elif PROOF:
            # One row per (transformation, method), including the control
            # that wins on the image-only fixture. A row count alone can
            # conceal duplicates or a missing transformation.
            methods=['页渡自动迁移','同页复制']
            records={(r[1],r[2]):r for r in data[1:]}
            assert set(records)=={(m,t) for m in modes for t in methods}
            for (change,method),row in records.items():
                assert row[0]=='双栏校对版' and row[3]=='已完成'
                control=method==methods[1]
                if change=='mixed':
                    written=3 if control else 0
                    expected=[0,0,0,0,6,3,written,3,written,0,0,0]
                else:
                    missed=6 if change=='raster' and not control else 0
                    shifted=6 if control and change in ('order','insert','inset') else 0
                    expected=[6,6-missed-shifted,shifted,missed]+[0]*8
                assert list(map(int,row[4:]))==expected,(change,method,row)
            print("Checked all 12 Practice rows, including the same-page control.")
    print('MuPDF. 19/19 identified marks on original pages. 6 + 360 + 12 marks on shifted pages.',dict(geom))
if __name__=='__main__':
    if PROOF and '--check' not in sys.argv:
        raise SystemExit('Generate inputs without --proof, run node tests/trybook.mjs --proof, then use --proof --check.')
    check() if '--check'in sys.argv else make()
