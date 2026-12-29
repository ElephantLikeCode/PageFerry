from guide_cn_audit import *
info=read(root/'screen.json')
assert not (base/'outputs').exists()
for n in [36,80,110,112]:
    k=info['order'][n-1];z=info['labels'][k]
    t,name=k.split('/')
    f=base/'pairs'/t;v=read(f/'truth.json')[name]
    with fitz.open(f/'old.pdf')as old,fitz.open(f/'new.pdf')as new,fitz.open()as book:
        a=BoundaryIndex(old);b=BoundaryIndex(new)
        a.size=[(p.rect.width,p.rect.height)for p in old];b.size=[(p.rect.width,p.rect.height)for p in new]
        i=v['source'];l=v['before']
        if v['page'] is not None:j=v['page'];r=v['after']
        elif 'length'in z:
            alt,_=assign(a,b,v);j=alt['page'];r=alt['after']
        else:
            j=pageLinks(a,b)[i][0];r=nearest(a,i,l,b,j)[0]
        assert fingerprint(j,r)==z['target']
        page=book.new_page(width=999,height=176)
        for doc,q,p,h,x in [(old,a,i,l,0),(new,b,j,r,500)]:
            draw(page,doc,p,boxes(q.text[p],h),fitz.Rect(x,0,x+494,175))
        page.get_pixmap(matrix=fitz.Matrix(1.34,1.34)).save(root/('wide%d.png'%n))
        print('case',n,'lines',len({l_ for l_,_ in l}),len({j_ for j_,_ in r}))
