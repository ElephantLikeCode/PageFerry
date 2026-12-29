"""Second OCR-D panel. Real images and line boxes, simulated changes and notes."""
from press_fetch import *
import scan_stage as earlier
import numpy as np
import fitz,io,sys
from PIL import Image
groups=['retouch','flatten','resample','concern']
def encode(rgb,q):
    body=io.BytesIO()
    if q:rgb.save(body,format='JPEG',quality=q,subsampling=2,optimize=False)
    else:rgb.save(body,format='PNG',compress_level=3)
    return body.getvalue()
def sheet(meta,num,j):
    earlier.directory=directory
    info=earlier.selected(meta,num,j)
    first=[82,88,92,95][(num+j)%4]
    q=50+((num*7+j*11)%min(43,first-50))
    with Image.open(directory/'source'/('oc%02d-%d.tif'%(num,j)))as src:
        normal=encode(src.convert('RGB'),first)
    with Image.open(io.BytesIO(normal))as src:
        img=src.convert('RGB')
    w,h=img.size
    alt=encode(img,q)
    shrink=encode(img.resize((round(.75*w),round(.75*h)),Image.Resampling.LANCZOS),q)
    png=encode(img,0)
    # Remove only a small segment of each line before the second JPEG
    # encoding. Pick a dark column of ink, not the entire line box.
    changed=np.array(img)
    hits=[]
    for box in info['boxes']:
        a,b,x,y=[round(t*(w/info['w']if i%2==0 else h/info['h']))for i,t in enumerate(box)]
        cut=changed[b:y,a:x]
        ink=(255-cut).mean(axis=2)
        stripe=max(4,min(x-a,round((y-b)*.56)))
        start=int(np.argmax(np.convolve(ink.sum(axis=0),np.ones(stripe),mode='valid')))
        if ink[:,start:start+stripe].max()<36:
            # A low-contrast or empty line is still marked by an
            # independent, visible revision.
            cut[:,start:start+stripe]=0
        else:cut[:,start:start+stripe]=255
        hits.append([a+start,b,a+start+stripe,y])
    edited=encode(Image.fromarray(changed),q)
    if hits:assert edited!=alt
    return dict(w=info['w'],h=info['h'],boxes=info['boxes'],normal=normal,
       retouch=alt,flatten=png,resample=shrink,edited=edited,change=hits,settings=[first,q,w,h])
def layout(kind,num):
    if kind in ('retouch','flatten'):return [((x+num)%4,kind)for x in (2,0,3,1)]
    if kind=='concern':return [((num+x)%4,t)for x,t in [(2,'normal'),(3,'edited'),(0,'retouch'),(2,'retouch')]]
    return [(i,kind)for i in range(4)]
def build(kind,num,images):
    refs={}
    with fitz.open()as doc:
        for page,(j,mode)in enumerate(layout(kind,num)):
            z=images[j];p=doc.new_page(width=z['w'],height=z['h'])
            p.insert_image(p.rect,stream=z[mode],keep_proportion=False)
            if kind=='normal':
                for box in z['boxes']:
                    m=p.add_highlight_annot(fitz.Rect(box))
                    key='case-%04d'%(len(refs)+1)
                    m.set_info(title='Folio Desk',content=key)
                    m.set_colors(stroke=(1,.9,.16));m.update()
                    vs=[round(float(v),4)for a in m.vertices for v in a]
                    refs[key]=dict(src=j,rect=vs)
        body=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
        with fitz.open(stream=body,filetype='pdf')as ck:
            assert len(ck)==4 and not any(pg.get_text()for pg in ck)
            assert sum(len(list(p.annots()))for p in ck)==len(refs)
    return body,refs
def stage():
    meta=read(directory/'source.json')
    assert meta['lock']==sha(directory/'chosen.json')
    assert read(directory/'chosen.json')['terms']==sha(h/'press-plan.md')
    assert len(meta['source'])==128
    for k,v in meta['source'].items():assert sha(directory/'source'/k)==v
    root=directory/'pairs';root.mkdir(exist_ok=True)
    inp={};sheets={}
    for n in range(16):
        prefix='pr%02d'%n
        rec=directory/(prefix+'.json')
        images=None
        if not rec.exists():
            images=[sheet(meta,n,j)for j in range(4)]
            old,refs=build('normal',n,images)
            for g in groups:
                tag=prefix+'-'+g;dest=root/tag
                dest.mkdir(exist_ok=True)
                new,_=build(g,n,images)
                goal={}
                seq=[j for j,_ in layout(g,n)]
                for key,z in refs.items():
                    j=z['src']
                    role=['positive','removed','repeat','concealed'][(j-n)%4]if g=='concern'else'positive'
                    target=seq.index(j)if role=='positive'else None
                    goal[key]=dict(**z,status=role,page=target)
                earlier.once(dest/'truth.json',goal)
                for fn,b in [('old.pdf',old),('new.pdf',new)]:
                    f=dest/fn
                    if f.exists():assert f.read_bytes()==b
                    else:f.write_bytes(b)
                hashes=[sha(dest/k)for k in ('old.pdf','new.pdf')]
                earlier.once(dest/'lock.json',dict(key=tag,split=g,group='controls',personal=False,book=n,
                    n=len(refs),goal=sha(dest/'truth.json'),input_sha256=hashes))
            save(rec,[dict(settings=z['settings'],change=z['change'])for z in images])
            del old,refs,new,images
        sheets[prefix]=read(rec)
        for g in groups:
            tag=prefix+'-'+g;dest=root/tag
            v=read(dest/'lock.json')
            assert v['goal']==sha(dest/'truth.json')
            assert v['input_sha256']==[sha(dest/k)for k in ('old.pdf','new.pdf')]
            assert v['n']==sum(len(x['change'])for x in sheets[prefix])>0
            inp[tag]=dict(n=v['n'],split=g,lock=sha(dest/'lock.json'),inputs=v['input_sha256'],truth=v['goal'])
        print(prefix,v['n'],flush=True)
    assert len(inp)==64 and len({v['inputs'][0]for v in inp.values()})==16
    priorinputs={x for v in read(prior/'ready.json')['inputs'].values()for x in v['inputs']}
    assert not any(x in priorinputs for v in inp.values()for x in v['inputs'])
    earlier.once(directory/'ready.json',dict(inputs=inp,source=sha(directory/'source.json'),sheets=sheets,
        code=sha(Path(__file__)),parser=sha(h/'scan_stage.py')))
    print('new sample',len(inp),sum(x['n']for x in inp.values())//4,sha(directory/'ready.json'))
if __name__=='__main__':stage()
