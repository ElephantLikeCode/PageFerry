"""Lock the drawing set and create both input and target documents."""
from draught_shapes import *
from draught_source import base as project
import hashlib
lab=project
shapes=['conventional','native']
modes=['same','reverse','inset','quarter','mixed']
commit='8408f858f840f2c30131c128a10cf5b1ffa9968e7e069cd2bf21d7a266469611'
def label(num):return 'set%02d'%num
def keys():
    return {label(i+1):list(range(t,min(54,t+9)))for i,t in enumerate(range(1,54,9))}
def pinned():
    spec=read(lab/'website.json')
    assert spec['data']==sig(lab/'plans.pdf')==commit
    spec=dict(origin=sig(lab/'website.json'),page_lists=keys(),families=shapes,modes=modes,
        rules=sig(here/'drawing-plan.md'),generators={k:sig(here/k)for k in ['draught_source.py','draught_shapes.py','drawing_stage.py','suni_pkg.py','suni_cli.py','suni_pair.py','suni_marks.py']},
        control=sig(here/'test91.html'))
    assert spec['control']==read(here/'build91.json')['test']
    fix(lab/'selection.json',spec)
    return spec
def compose(src,indices,mode):
    root=fitz.open()
    if mode!='same':
        page=root.new_page(width=595,height=842)
        page.insert_text((42,74),'PART RECORDS   /   TECHNICAL DRAWINGS',fontsize=17)
    indexes=list(range(len(indices)))
    if mode!='same':indexes.reverse()
    dest=[None]*len(indices)
    roles=['keep']*len(indices)
    all_pages={}
    for i in indexes:
        seq=indices[i]
        role='keep'if mode!='mixed'else ['keep','drop','double','changed'][(seq-1)%4]
        roles[i]=role
        if role=='drop':continue
        w,h=src[i].rect.width,src[i].rect.height
        dt=[1.,0.,0.,0.]
        if mode=='inset':
            s=[.75,.9,1.1,1.25][(seq-1)%4]
            dx=37+seq%6*8;dy=71-seq%5*9
            p=root.new_page(width=w*s+dx+62,height=h*s+dy+35)
            p.show_pdf_page(fitz.Rect(dx,dy,dx+w*s,dy+h*s),src,i,keep_proportion=True)
            dt=[s,dx,dy,0.]
        else:
            root.insert_pdf(src,from_page=i,to_page=i,links=False,annots=False,widgets=False)
            p=root[-1]
            if mode=='quarter':
                p.set_rotation(90)
                dt=[1.,h,0.,1.]
            if role=='changed':
                # Extra conflicting detail at a known measurement region.
                p.draw_rect((w*.19-24,h*.16-10,w*.19+24,h*.16+10),color=(.1,.1,.1),width=2.25)
                p.draw_line((w*.19-24,h*.16-10),(w*.19+24,h*.16+10),color=(.1,.1,.1),width=2.25)
        if role=='keep':dest[i]=[len(root)-1,dt]
        all_pages[str(len(root)-1)]=role
        if role=='double':
            root.insert_pdf(src,from_page=i,to_page=i,links=False,annots=False,widgets=False)
            all_pages[str(len(root)-1)]=role
    value=encode(root);n=len(root);root.close()
    return value,dict(original=len(indices),new=n,roles=roles,dest=dest,pages=all_pages)
def stage():
    pin=pinned()
    print('selected',sig(lab/'selection.json'))
    with fitz.open(lab/'plans.pdf')as doc:
        for key,idx in keys().items():
            with fitz.open()as small:
                small.insert_pdf(doc,from_page=idx[0],to_page=idx[-1],annots=False,links=False,widgets=False)
                assert len(idx)==len(small)
                clean=encode(small)
            out=lab/'books'/key
            fix(out/'clean.pdf',clean)
            with fitz.open(stream=clean,filetype='pdf')as old:
                for i,p in enumerate(old):job_shapes(old,p,idx[i])
                fix(out/'conventional.pdf',encode(old))
            with fitz.open(stream=clean,filetype='pdf')as original:
                for mode in modes:
                    data,goal=compose(original,idx,mode)
                    fix(out/(mode+'.pdf'),data)
                    fix(out/(mode+'.json'),goal)
                print(key,len(idx),'sheets')
            # Only the unmarked, published exercise sheets enter the
            # native generator. Its name convention reuses the same guard.
            fix(lab/'generation'/key/'old.pdf',clean)
            gc.collect()
if __name__=='__main__':stage()
