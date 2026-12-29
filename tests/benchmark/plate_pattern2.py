"""Programmatic chart packets for single-image reprints. The source has
embedded, addressable annotations, never a flattened note."""
import random,fitz,hashlib,sys,json,io
from PIL import Image,ImageDraw
from pathlib import Path
from collections import Counter
def chart(code,kind):
    w,h=600,800
    im=Image.new('L',(w,h),255)
    ink=ImageDraw.Draw(im)
    r=random.Random(code)
    for j in range(9):
        x=j*61+27
        ink.rectangle((x,460-r.randint(30,394),x+35,460),fill=r.randrange(25,170))
    for j in range(6):
        y=j*37+496
        ink.line((26,y,r.randint(372,575),y),fill=40,width=1)
        for col in range(4):
            x=30+col*130
            ink.rectangle((x,y+10,x+r.randint(21,114),y+24),fill=r.randint(110,204))
    ink.rectangle((25,24,565,48),fill=35)
    ink.rectangle((30,737,182,758),fill=r.randint(25,125))
    if kind=='rgb':im=im.convert('RGB')
    return im
def assembled(seed,kind,n,quality=88):
    sheet=fitz.open()
    for i in range(n):
        im=chart(seed+17*i,kind)
        data=io.BytesIO()
        if kind=='lossless':im.save(data,format='PNG')
        else:im.save(data,format='JPEG',quality=quality)
        p=sheet.new_page(width=600,height=800)
        p.insert_image(p.rect,stream=data.getvalue())
    return sheet
def marks(old):
    for j,p in enumerate(old):
        line=p.add_line_annot((35+5*j,350),(380-j*13,415))
        square=p.add_rect_annot(fitz.Rect(55,75+8*j,142,252))
        pen=p.add_ink_annot([[(35,525),(75+j,490),(113,524),(147,475)],[(120,482),(107,531)]])
        text=p.add_freetext_annot(fitz.Rect(200,71+j*13,475,116+j*13),'Bar %s needs a date'%j,fontsize=12)
        for i,mark in enumerate([line,square,pen,text]):
            mark.set_info(title='Copy desk',content=mark.info['content']if i==3 else 'Chart %d / item %d'%(j,i))
            mark.set_flags(4);mark.update()
def make(path,seed,kind,scenario,n=4):
    path.mkdir(parents=True,exist_ok=True)
    with assembled(seed,kind,n)as old,assembled(seed+1,kind,n)as other,assembled(seed,kind,n,67)as almost,fitz.open()as target:
        target.new_page(width=612,height=804).insert_text((72,231),'Proof copy, revised colophon',fontsize=12)
        slots=[]
        order=list(range(n))
        if scenario!='cover':random.Random(seed+791).shuffle(order)
        for i in order:
            repeated=scenario in ('double','variant','aside','alternate')
            if scenario=='blank':continue
            if scenario=='mixed':
                if i%3==0:continue
                repeated=i%3==1
            for step in range(2 if repeated else 1):
                source=almost if scenario=='variant'and step or scenario=='alternate'and not step or scenario=='reencode'else other if scenario=='unrelated'else old
                scale=(.85,.75,.9,1.12,.68)[(i+step*2)%5]
                x=32+8*step+(i%3);y=53+step*7
                w,h=600*scale,800*scale
                if scenario in ('aside','alternate')and step:
                    target.insert_pdf(old,from_page=i,to_page=i,annots=False)
                    continue
                if scenario in ('cover','same'):
                    target.insert_pdf(old,from_page=i,to_page=i,annots=False)
                    x=y=0;scale=1
                else:
                    p=target.new_page(width=w+72,height=h+100)
                    p.show_pdf_page(fitz.Rect(x,y,x+w,y+h),source,i,keep_proportion=False)
                    if scenario=='overlay':
                        p.draw_rect(fitz.Rect(70,100,147,340),color=None,fill=(1,1,1))
                    if scenario=='cut':
                        p.set_cropbox(fitz.Rect(0,0,p.rect.width*.8,p.rect.height))
                    if scenario=='added':
                        p.insert_text((62,36),'Another edition',fontsize=12)
                slots.append([i,len(target)-1,scale,x,y,not repeated and scenario in ('mixed','clean','same','cover','added','reencode')])
        marks(old)
        before=old.tobytes(no_new_id=True,garbage=2,deflate=True)
        after=target.tobytes(no_new_id=True,garbage=2,deflate=True)
    for name,data in [('old',before),('target',after)]:
        f=path/(name+'.pdf')
        if f.exists():assert f.read_bytes()==data
        else:f.write_bytes(data)
    return slots
if __name__=='__main__':
    home=Path(sys.argv[1])
    for key in sys.argv[2:]:
        a,b=key.split('-')
        make(home/key,13567,a,b)
