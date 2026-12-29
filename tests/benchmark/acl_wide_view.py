from acl_width import *
vals=read(home/'review.json')['cases']
counts=Counter()
sides=Counter()
for d,files,x in available('hold'):
    tag=d.name
    source=read(d/'truth.json')
    for row in read(home/'marks'/tag/'gamma.json')['scores']:
        if row[1]!='gamma' or source[row[0].split('/')[1]]['kind']!='printed':continue
        n,m,i,s,z,b,v,t=row[3:];counts[v]+=1
        sides[(('more'if i==n else 'less'if i==m else 'both'),bool(t))]+=1
    todo=[(k,a['number']) for k,a in vals.items()if a['number']in (4,6,20,23)and k.startswith(tag+'/')]
    if not todo:continue
    regions={}
    for path in (home/'internal'/tag).glob('*.json'):regions.update(read(path))
    with fitz.open(files[0])as old,fitz.open(files[1])as new:
        g=BoundaryIndex(old);j=BoundaryIndex(new)
        for k,n in todo:
            ref=source[k.split('/')[1]]
            i=ref['source'];a=ref['before'];l,b=regions[k]
            left=boxes(g.text[i],a);right=boxes(j.text[l],b)
            with fitz.open()as v:
                out=v.new_page(width=930,height=246)
                for p,doc,jj,bb in [(0,old,i,left),(1,new,l,right)]:
                    page=doc[jj];R=page.rect
                    rect=fitz.Rect(bb[0])
                    for z in bb[1:]:rect.include_rect(fitz.Rect(z))
                    w=min(355,R.width-4);h=min(185,R.height-4)
                    cx=max(1,min(R.x1-w-1,(rect.x0+rect.x1-w)/2))
                    cy=max(1,min(R.y1-h-1,(rect.y0+rect.y1-h)/2))
                    clip=fitz.Rect(cx,cy,cx+w,cy+h)
                    dst=fitz.Rect(p*465,0,p*465+w*1.3,h*1.3)
                    out.show_pdf_page(dst,doc,jj,clip=clip)
                    for zz in bb:out.draw_rect(fitz.Rect(zz)*clip.torect(dst),color=None,fill=(1,.68,.07),fill_opacity=.38)
                out.get_pixmap(matrix=fitz.Matrix(1.3,1.3)).save(home/('broad-%d.png'%n))
print('printed',counts,sides)
