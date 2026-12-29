"""New titles. Re-render empty replicas of marked pages, never their ink."""
from repress_fetch import *
import scan_stage as earlier
import fitz,pypdfium2 as pdfium,io,gc
from PIL import Image
groups=['raster','pdfium','swap','overlay','mixed']
resolutions=[96,110,123,135,144,158,171]
def sheet(meta,i,j):
    earlier.directory=directory
    region=earlier.selected(meta,i,j)
    loc=directory/'source'/('oc%02d-%d.tif'%(i,j))
    with Image.open(loc)as photo:
        RGB=photo.convert('RGB')
        width,height=RGB.size
        out=io.BytesIO()
        RGB.save(out,format='JPEG',quality=89,subsampling=2,optimize=False)
    return dict(w=region['w'],h=region['h'],boxes=region['boxes'],
        jpeg=out.getvalue(),size=[width,height],
        fixed=resolutions[(4*i+j)%len(resolutions)],trim=int(width*48/region['w']+.5))
def serialize(doc):
    return doc.tobytes(garbage=3,no_new_id=True,deflate=True)
def original(items):
    refs={}
    with fitz.open()as d:
        for j,z in enumerate(items):
            p=d.new_page(width=z['w'],height=z['h'])
            p.insert_image(p.rect,stream=z['jpeg'],keep_proportion=False)
            for span in z['boxes']:
                m=p.add_highlight_annot(fitz.Rect(span))
                key='case-%04d'%(len(refs)+1)
                m.set_info(title='Folio Desk',content=key);m.set_colors(stroke=(1,.9,.16));m.update()
                refs[key]=dict(src=j,rect=[round(float(v),4)for xy in m.vertices for v in xy])
        return serialize(d),refs
def order(g,i):
    if g=='swap':return [((i+k)%4,'print')for k in (2,0,3,1)]
    if g=='mixed':return [((i+k)%4,t)for k,t in [(2,'print'),(3,'mask'),(0,'print'),(2,'original')]]
    return [(k,'print')for k in range(4)]
def recolour(pixels,role,tag,z):
    height,width=pixels.height,pixels.width
    blocks=[]
    if tag=='overlay':
        blocks=[(1,1,4,4)]
        assert all(b[0]*width/z['w']>=4 or b[1]*height/z['h']>=4 for b in z['boxes'])
    elif role=='mask':
        for x0,y0,x1,y1 in z['boxes']:
            x=int(.5*(x0+x1)*width/z['w'])
            r=max(5,int(.5*(y1-y0)*height/z['h']))
            blocks.append((x-r,int(y0*height/z['h']),x+r,int(y1*height/z['h']+.99)))
    if not blocks:return pixels
    src=bytearray(pixels.samples)
    for x0,y0,x1,y1 in blocks:
        assert 0<=x0<x1<=width and 0<=y0<y1<=height
        for y in range(y0,y1):
            offset=3*(x0+y*width)
            src[offset:offset+(x1-x0)*3]=b'\x0c\x33\x92'*(x1-x0)
    assert src!=pixels.samples
    return fitz.Pixmap(fitz.csRGB,width,height,bytes(src),0)
def version(tag,i,items,old):
    dims=[]
    with fitz.open(stream=old,filetype='pdf')as pdf,fitz.open()as target,pdfium.PdfDocument(old)as second:
        for j,role in order(tag,i):
            z=items[j]
            p=target.new_page(width=z['w'],height=z['h'])
            if role=='original':
                p.insert_image(p.rect,stream=z['jpeg'],keep_proportion=False)
                dims.append([j,0,*z['size']])
                continue
            dpi=z['trim']if tag in ('swap','mixed')else z['fixed']
            if tag=='pdfium':
                pg=second[j]
                bitmap=pg.render(scale=dpi/72,draw_annots=False)
                img=bitmap.to_pil().convert('RGB')
                pixels=fitz.Pixmap(fitz.csRGB,img.width,img.height,img.tobytes(),0)
                bitmap.close();pg.close()
            else:
                pixels=pdf[j].get_pixmap(dpi=dpi,alpha=False,annots=False,colorspace=fitz.csRGB)
            pixels=recolour(pixels,role,tag,z)
            p.insert_image(p.rect,pixmap=pixels,keep_proportion=False)
            dims.append([j,dpi,pixels.width,pixels.height])
        result=serialize(target)
    with fitz.open(stream=result,filetype='pdf')as check:
        assert len(check)==4 and all(not p.get_text()and not list(p.annots())for p in check)
    return result,dims
def stage():
    sel=read(directory/'chosen.json')
    source=read(directory/'source.json')
    assert source['lock']==sha(directory/'chosen.json')and sel['terms']==sha(h/'repress-plan.md')
    assert len(source['source'])==96
    assert all(sha(directory/'source'/k)==v for k,v in source['source'].items())
    root=directory/'pairs';root.mkdir(exist_ok=True)
    inp={};sheets={}
    for i in range(12):
        prefix='rp%02d'%i
        prior=directory/(prefix+'.json')
        if not prior.exists():
            data=[sheet(source,i,j)for j in range(4)]
            old,refs=original(data)
            sizes={}
            for g in groups:
                tag=prefix+'-'+g;dest=root/tag;dest.mkdir(exist_ok=True)
                new,sizes[g]=version(g,i,data,old)
                assert new!=old
                seq=[k for k,_ in order(g,i)]
                goal={}
                for key,v in refs.items():
                    j=v['src']
                    role=['positive','removed','repeat','concealed'][(j-i)%4]if g=='mixed'else'positive'
                    target=seq.index(j)if role=='positive'else None
                    goal[key]=dict(**v,status=role,page=target)
                earlier.once(dest/'truth.json',goal)
                for fn,raw in [('old.pdf',old),('new.pdf',new)]:
                    f=dest/fn
                    if f.exists():assert f.read_bytes()==raw
                    else:f.write_bytes(raw)
                hashes=[sha(dest/k)for k in ('old.pdf','new.pdf')]
                earlier.once(dest/'lock.json',dict(key=tag,split=g,group='controls',personal=False,book=i,
                    n=len(refs),goal=sha(dest/'truth.json'),input_sha256=hashes))
                del new,raw
                gc.collect();fitz.TOOLS.store_shrink(96)
            earlier.once(prior,dict(dimensions=sizes,pages=[dict(original=z['size'],n=len(z['boxes']))for z in data]))
            del old,data
        sheets[prefix]=read(prior)
        for g in groups:
            tag=prefix+'-'+g
            d=root/tag
            lock=read(d/'lock.json')
            assert lock['goal']==sha(d/'truth.json')
            assert lock['input_sha256']==[sha(d/k)for k in ('old.pdf','new.pdf')]
            assert lock['n']==sum(z['n']for z in sheets[prefix]['pages'])
            inp[tag]=dict(n=lock['n'],split=g,lock=sha(d/'lock.json'),inputs=lock['input_sha256'],truth=lock['goal'])
        print(prefix,lock['n'],flush=True)
    assert len(inp)==60 and len({v['inputs'][0]for v in inp.values()})==12
    old={v for label in ['scans','press','bindery']for pair in read(basedir/label/'ready.json')['inputs'].values()for v in pair['inputs']}
    assert all(not any(x in old for x in z['inputs'])for z in inp.values())
    earlier.once(directory/'ready.json',dict(inputs=inp,source=sha(directory/'source.json'),sheets=sheets,
        code=sha(Path(__file__)),parser=sha(h/'scan_stage.py')))
    print('new sample',len(inp),sum(x['n']for x in inp.values())//5,sha(directory/'ready.json'),flush=True)
if __name__=='__main__':stage()
