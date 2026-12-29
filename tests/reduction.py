"""Generate controlled changes to the same physical scan. No network."""
from pathlib import Path
from PIL import Image, ImageDraw
import fitz,io
out=Path('qa/reduction')
out.mkdir(parents=True,exist_ok=True)
def rgb(kind,index):
    p=Image.new('RGB',(930,1296),'#fff')
    g=ImageDraw.Draw(p)
    for i in range(24):
        if i%5==2+index:continue
        g.line([91,75+i*47,781-25*(i%7),75+i*47],fill='#123456',width=8)
    for i in range(131):
        x=i%12
        if i%7==0:continue
        y=i//12
        g.rectangle([81+61*x,110+57*y,105+61*x,124+57*y],fill=['#786c37','#132634','#463a07'][i%3])
    return p
def encode(im,k='PNG',q=86):
    f=io.BytesIO();im.save(f,k,quality=q,optimize=False)
    return f.getvalue()
def load(data):
    with Image.open(io.BytesIO(data))as im:return im.convert('RGB')
def pic(j,kind):
    img=rgb(kind,j);jpeg=encode(img,'JPEG')
    if kind=='jpg':return jpeg
    base=load(jpeg)
    if kind.startswith("rz"):
        factor={'rz48':.48,'rz50':.5,'rz61':.61,'rz55':.55,'rz65':.65,'rzneg':.5,'rzedit':.58,'rzlast':.5,'rz70':.70,'rz75':.75,'rz85':.85,'rz91':.91,'rzlarge':1.1}.get(kind,.78)
        if kind=='rzmark':
            ImageDraw.Draw(base).rectangle([200,278,210,303],fill='#111733')
        if kind in ['rzremove','rzedit']:
            ImageDraw.Draw(base).rectangle([84,150,615,190],fill='white')
        if kind in ['rzcorner','rzneg']:
            ImageDraw.Draw(base).rectangle([817,1200,821,1205],fill='#111733')
        dims=round(base.width*factor),round(base.height*factor)
        if kind=='rzratio':dims=dims[0]+3,dims[1]
        im=base.resize(dims,Image.Resampling.NEAREST if kind=='rzother' else Image.Resampling.LANCZOS)
        if kind=='rzpixel':im.putpixel((70,84),(7,2,12))
        if kind=='rzlast':im.putpixel((im.width-1,im.height-1),(254,255,255))
        return encode(im)if kind in ['rz70','rzpixel','rz91','rz50','rzlast']else encode(im,'JPEG',76)
    raise ValueError(kind)
def emission(name,kind,marked=False,order=(0,1),proportional=False):
    with fitz.open()as pdf:
        if kind=='cover':pdf.new_page(width=465,height=648)
        for slot,i in enumerate(order):
            pg=pdf.new_page(width=465,height=648)
            pg.insert_image(pg.rect,stream=pic(i,kind if isinstance(kind,str)else kind[slot]),keep_proportion=proportional)
            if marked:
                for c in range(3):
                    a=pg.add_highlight_annot(fitz.Rect(44,40+c*37,321,59+c*37))
                    a.set_info(content='test-'+str(i)+'-'+str(c),title='Folio Workshop')
                    a.update()
        body=pdf.tobytes(no_new_id=True,deflate=True,garbage=3)
    target=out/(name+'.pdf')
    target.write_bytes(body)
emission('old','jpg',True)
for k in ['rz48','rz50','rz55','rz61','rzlast','rzedit','rzneg','rz65','rz70','rz75','rz85','rz91','rzmark','rzremove','rzcorner','rzratio','rzpixel','rzother','rzlarge']:emission(k,k,False,[1,0])
emission('rzrepeat','rz75',False,[1,0,0])
emission('rzmixed',['rz85','rz75','jpg'],False,[1,0,0])
emission('rzfit','rz75',False,[1,0],True)
