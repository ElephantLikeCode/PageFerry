"""Unseen sample. Inspect only data and invariants during construction."""
from bindery_fetch import *
import scan_stage as earlier
import fitz,io,sys,gc
import numpy as np
from PIL import Image
groups=['unpacked','reduced','editor','reprint','mixed']
def encode(rgb,q):
    body=io.BytesIO()
    if q:rgb.save(body,format='JPEG',quality=q,subsampling=2,optimize=False)
    else:rgb.save(body,format='PNG',compress_level=3)
    return body.getvalue()
def sheet(meta,num,j):
    earlier.directory=directory
    info=earlier.selected(meta,num,j)
    first=89
    choose=(4*num+j)
    ratio=[.61,.69,.72,.80,.87,.94][(num+2*j)%6]
    # Alternate the output encoding for each cycle of the same scale.
    # Set JPEG quality from page number only, independent of the outcome.
    quality=0 if (choose+num//6)%2 else 56+(7*choose)%33
    with Image.open(directory/'source'/('oc%02d-%d.tif'%(num,j)))as src:
        normal=encode(src.convert('RGB'),first)
    with Image.open(io.BytesIO(normal))as src:img=src.convert('RGB')
    w,h=img.size
    def reduced(im,fraction,level):
        size=round(fraction*w),round(fraction*h)
        return encode(im.resize(size,Image.Resampling.LANCZOS),level)
    changes=[];mask=np.array(img)
    for box in info['boxes']:
        a,b,x,y=[round(t*(w/info['w']if i%2==0 else h/info['h']))for i,t in enumerate(box)]
        raw=mask[b:y,a:x]
        ink=(255-raw).mean(axis=2)
        stripe=max(4,min(x-a,round(.65*(y-b))))
        left=int(np.argmax(np.convolve(ink.sum(axis=0),np.ones(stripe),mode='valid')))
        sub=raw[:,left:left+stripe]
        sub[:]=0 if sub.min()>210 else 255
        changes.append([a+left,b,a+left+stripe,y])
    clean=reduced(img,.81,70);revision=reduced(Image.fromarray(mask),.81,70)
    if changes:assert revision!=clean
    return dict(w=info['w'],h=info['h'],boxes=info['boxes'],normal=normal,
                unpacked=encode(img,0),reduced=reduced(img,ratio,quality),
                alternate=clean,edited=revision,change=changes,settings=[first,quality,w,h,ratio])
def layout(kind,num):
    if kind=='unpacked':return [((num+k)%4,kind)for k in (2,1,3,0)]
    if kind=='reduced':return [((num+k)%4,kind)for k in (1,3,0,2)]
    if kind=='mixed':return [((num+k)%4,mode)for k,mode in [(3,'edited'),(2,'alternate'),(0,'alternate'),(2,'normal')]]
    return [(j,'normal')for j in range(4)]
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
        if kind=='editor':
            def streams():
                return [hashlib.sha256(doc.xref_stream_raw(pg.get_images()[0][0])).hexdigest()for pg in doc]
            prev=streams()
            doc.rewrite_images(quality=72)
            for idx,(a,b) in enumerate(zip(prev,streams())):images[idx]['rewritten']=a!=b
        if kind=='reprint':
            # Actual renderer, including the rounding of the new canvas.
            with fitz.open()as rendered:
                for idx,pg in enumerate(doc):
                    px=pg.get_pixmap(dpi=126,alpha=False,annots=False,colorspace=fitz.csRGB)
                    box=pg.rect;target=rendered.new_page(width=box.width,height=box.height)
                    target.insert_image(target.rect,pixmap=px,keep_proportion=False)
                out=rendered.tobytes(garbage=3,deflate=True,no_new_id=True)
                with fitz.open(stream=out,filetype='pdf') as check:
                    assert len(check)==4 and all(not p.get_text()and not list(p.annots())for p in check)
                return out,{}
        body=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
        with fitz.open(stream=body,filetype='pdf')as ck:
            assert len(ck)==4 and not any(pg.get_text()for pg in ck)
            assert sum(len(list(p.annots()))for p in ck)==len(refs)
    return body,refs
def stage():
    meta=read(directory/'source.json')
    assert meta['lock']==sha(directory/'chosen.json')
    assert read(directory/'chosen.json')['terms']==sha(h/'bindery-plan.md')
    assert len(meta['source'])==96
    for k,v in meta['source'].items():assert sha(directory/'source'/k)==v
    root=directory/'pairs';root.mkdir(exist_ok=True)
    inp={};sheets={}
    for n in range(12):
        prefix='bi%02d'%n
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
                    role=['positive','removed','repeat','concealed'][(j-n)%4]if g=='mixed'else'positive'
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
            save(rec,[dict(settings=z['settings'],change=z['change'],rewritten=z['rewritten'])for z in images])
            del old,refs,new,images
        gc.collect();fitz.TOOLS.store_shrink(94)
        sheets[prefix]=read(rec)
        for g in groups:
            tag=prefix+'-'+g;dest=root/tag
            v=read(dest/'lock.json')
            assert v['goal']==sha(dest/'truth.json')
            assert v['input_sha256']==[sha(dest/k)for k in ('old.pdf','new.pdf')]
            assert v['n']==sum(len(x['change'])for x in sheets[prefix])>=0
            inp[tag]=dict(n=v['n'],split=g,lock=sha(dest/'lock.json'),inputs=v['input_sha256'],truth=v['goal'])
        print(prefix,v['n'],flush=True)
    assert len(inp)==60 and len({v['inputs'][0]for v in inp.values()})==12
    priorinputs={x for study in ['scans','press']for v in read(basedir/study/'ready.json')['inputs'].values()for x in v['inputs']}
    assert not any(x in priorinputs for v in inp.values()for x in v['inputs'])
    earlier.once(directory/'ready.json',dict(inputs=inp,source=sha(directory/'source.json'),sheets=sheets,
        code=sha(Path(__file__)),parser=sha(h/'scan_stage.py')))
    print('new sample',len(inp),sum(x['n']for x in inp.values())//5,sha(directory/'ready.json'))
if __name__=='__main__':stage()
