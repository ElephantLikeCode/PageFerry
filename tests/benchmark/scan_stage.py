"""Construct unsearchable scan PDFs and deterministic placement controls.
Real Berlin State Library scans and line polygons. Test reader marks only.
The programs read test scans through hashes, never the reference rectangles.
"""
from scan_sources import *
from collections import Counter
import io,fitz,xml.etree.ElementTree as ET
from PIL import Image
from pathlib import Path
groups=['same','cover','reorder','recode','mixed']
here=Path(__file__).parent
def selected(data,book,ind):
    tag='oc%02d-%d'%(book,ind)
    def path(ext):
        file=directory/'source'/(tag+ext)
        assert sha(file)==data['source'][file.name]
        return file
    file=path('.xml')
    by=file.read_bytes()
    assert len(by)<8*1024**2 and not any(k in by.upper() for k in (b'<!DOCTYPE',b'<!ENTITY'))
    page=ET.fromstring(by).find('.//{*}Page')
    w,h=map(int,[page.get('imageWidth'),page.get('imageHeight')])
    assert w*h<=45000000 and w>100 and h>100
    factor=795/max(w,h)
    boxes=[]
    for t in page.findall('.//{*}TextLine'):
        elem=t.find('./{*}Coords')
        if elem is None:continue
        pts=[tuple(map(float,pair.split(',')))for pair in elem.get('points').split()]
        xs,ys=zip(*pts)
        if not(0<=min(xs)<max(xs)<=w and 0<=min(ys)<max(ys)<=h):continue
        rect=[round(v*factor,3)for v in (min(xs),min(ys),max(xs),max(ys))]
        z=fitz.Rect(rect)
        if 3<=z.height<=52 and z.width>=50 and z.width>z.height*3 and min(z.x0,z.y0)>3:boxes.append(rect)
    boxes.sort(key=lambda r:(r[1],r[0],r[3],r[2]))
    # Spread probes across the page. No inspection of a method's output.
    if len(boxes)>8:boxes=[boxes[int((i+.5)*len(boxes)/8)]for i in range(8)]
    with Image.open(path('.tif'))as im:
        assert im.size==(w,h) and im.getexif().get(274,1)==1
        rgb=im.convert('RGB')
        normal=io.BytesIO()
        rgb.save(normal,format='JPEG',quality=91,optimize=False)
        light=io.BytesIO()
        with Image.open(io.BytesIO(normal.getvalue()))as older:
            older.save(light,format='JPEG',quality=67,optimize=False)
    return dict(w=w*factor,h=h*factor,boxes=boxes,normal=normal.getvalue(),light=light.getvalue())
def layout(kind,book):
    if kind=='cover':return [-1,0,1,2,3]
    if kind=='reorder':return [2,0,3,1]
    if kind=='mixed':return [(v+book)%4 for v in [2,3,0,2]]
    return list(range(4))
def build(book,imgs):
    docs={}
    counter=0
    for kind in ['source',*groups]:
        block=[]
        with fitz.open()as doc:
            for ind in layout(kind,book):
                if ind<0:
                    pg=doc.new_page(width=544,height=795)
                    pg.draw_rect(fitz.Rect(54,80,499,150),fill=(.2,.2,.2))
                    continue
                img=imgs[ind]
                p=doc.new_page(width=img['w'],height=img['h'])
                p.insert_image(p.rect,stream=img['light'if kind=='recode'else'normal'],keep_proportion=False)
                for box in img['boxes']:
                    if kind=='source':
                        counter+=1
                        key='case-%04d'%counter
                        a=p.add_highlight_annot(fitz.Rect(box))
                        a.set_info(title='Folio Desk',content=key)
                        a.set_colors(stroke=(1,.9,.16));a.update()
                        pts=[round(float(v),4)for pt in a.vertices for v in pt]
                        block.append(dict(note=key,src=ind,coords=pts))
                    if kind=='mixed'and ind==(3+book)%4:
                        p.draw_rect(fitz.Rect(box)+(-2,-2,2,2),color=None,width=0,fill=(1,1,1),overlay=True)
            body=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
            with fitz.open(stream=body,filetype='pdf')as ck:
                assert len(ck)==len(doc)and not any(pg.get_text()for pg in ck)
                assert sum(len(list(pg.annots()))for pg in ck)==len(block)
        docs[kind]=body
        if kind=='source':refs=block
    return docs,refs
def once(f,t):
    if not f.exists():save(f,t)
    else:assert read(f)==t
def stage():
    meta=read(directory/'source.json')
    assert meta['lock']==sha(directory/'chosen.json')
    assert meta['commit']=='481f7235acfc1f78e88b3c2f22f551595c3f2032'
    assert read(directory/'chosen.json')['terms']==sha(here/'scan-plan.md')
    root=directory/'pairs';root.mkdir(exist_ok=True)
    index={};sizes={}
    for k in range(14):
        prefix='oc%02d'%k
        imgs=[selected(meta,k,i)for i in range(4)]
        sizes[prefix]=[len(t['boxes'])for t in imgs]
        if (root/(prefix+'-mixed')/'lock.json').is_file():
            bodies=refs=None
        else:bodies,refs=build(k,imgs)
        for kind in groups:
            key=prefix+'-'+kind
            where=root/key;where.mkdir(exist_ok=True)
            lock=where/'lock.json'
            if not lock.exists():
                assert bodies
                sequence=layout(kind,k)
                goal={}
                for t in refs:
                    i=t['src']
                    status='positive'if kind!='mixed'else ['positive','removed','repeat','concealed'][(i-k)%4]
                    page=sequence.index(i)if status=='positive'else None
                    goal[t['note']]=dict(src=i,rect=t['coords'],page=page,status=status)
                save(where/'truth.json',goal)
                (where/'old.pdf').write_bytes(bodies['source']);(where/'new.pdf').write_bytes(bodies[kind])
                hashes=[sha(where/name)for name in ['old.pdf','new.pdf']]
                save(lock,dict(key=key,split=kind,group='controls',personal=False,book=k,n=len(refs),goal=sha(where/'truth.json'),input_sha256=hashes))
            z=read(lock)
            assert z['n']==sum(sizes[prefix])and z['goal']==sha(where/'truth.json')
            assert z['input_sha256']==[sha(where/n)for n in ['old.pdf','new.pdf']]
            index[key]=dict(n=z['n'],split=kind,lock=sha(lock),inputs=z['input_sha256'],truth=z['goal'])
        print(prefix,sizes[prefix],flush=True)
    receipt=directory/'ready.json'
    once(receipt,dict(inputs=index,source=sha(directory/'source.json'),probes=sizes,code=sha(Path(__file__))))
    print('pairs',len(index),'rows per scenario',sum(sum(x)for x in sizes.values()),sha(receipt))
if __name__=='__main__':stage()
