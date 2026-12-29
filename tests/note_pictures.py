"""FreeText pictures and standard-font punctuation. Entirely synthetic.
Exercise a reordered pair, a duplicated sheet and local, per-annotation
refusals. Do not distribute copies of a particular editor's documents.
"""
import json,sys,fitz,re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
home=Path('qa/note-pictures')
negatives=('hidden mask size depth no-mask two-paints second-resource rotation opaque invisible palette label xml text '
           'code compressed group move font wrong-encoding apostrophe body action locked border bounds').split()

def obj(doc,d,stream=None):
    i=doc.get_new_xref()
    doc.update_object(i,d)
    if stream is not None:doc.update_stream(i,stream,compress=1)
    return i

def ref(n):return str(n)+' 0 R'
def sheet(doc,num=1):
    p=doc.new_page(width=540,height=690)
    p.insert_text((30,65),'Field study records, transect '+str(num),fontsize=17)
    p.insert_text((30,100),'Record the change in the tide before leaving the station. Consult notes in the margin.',fontsize=11)
    p.draw_rect(fitz.Rect(44,146,126+num*31,312),color=(.3,.6,.1))
    p.insert_text((36,525),'Measured at '+str(10+num)+' hours. Readings are local to this sample.',fontsize=12)
    return p

def picture(doc,p,bad=''):
    w,h=320,52
    surface=Image.new('L',(w,h),0)
    phrase='Keep tide & time'
    ImageDraw.Draw(surface).text((7,7),phrase,fill=255,font=ImageFont.load_default(size=28))
    mask=surface.tobytes()
    if bad=='opaque':mask=b'\xff'*(w*h)
    if bad=='invisible':mask=b'\0'*(w*h)
    if bad=='size':mask=mask[:-1]
    rgb=bytearray()
    for i,a in enumerate(mask):
        if bad=='palette':rgb.extend((i%256,i//256,i%189))
        else:rgb.extend((191,32,68)if a else(23,71,29)if bad=='hidden'else(0,0,0))
    base=f'/Type/XObject/Subtype/Image/Width {w}/Height {h}/BitsPerComponent '
    sm=obj(doc,'<<'+base+'8/ColorSpace/DeviceGray>>',mask)
    header=base+('4'if bad=='depth'else'8')+'/ColorSpace/DeviceRGB/HRes 144/VRes 144'
    if bad!='no-mask':header+='/SMask '+ref(sm)
    image=obj(doc,'<<'+header+'>>',bytes(rgb))
    table='/Im3 '+ref(image)
    if bad=='second-resource':table+=' /Im8 '+ref(image)
    extra='/Matrix [0 1 -1 0 0 0]'if bad=='rotation'else'/Group <</S/Transparency>>'if bad=='group'else''
    prog=b'q q 320 0 0 52 0 0 cm /Im3 Do Q Q'
    if bad=='two-paints':prog+=b' /Im3 Do'
    if bad=='code':prog+=b' q Q'
    if bad=='move':prog=prog.replace(b'52 0 0',b'52 0 1')
    ap=obj(doc,f'<</Type/XObject/Subtype/Form/FormType 1/BBox [0 0 320 52]{extra}/Resources<</XObject<<{table}>>>>>>',prog)
    if bad=='compressed':doc.xref_set_key(image,'Filter','/Other')
    if bad=='mask':doc.xref_set_key(sm,'Width',str(w-1))
    if bad=='bounds':doc.xref_set_key(sm,'Height','4000000')
    rc='<?xml version="1.0"?><body><p><span style="color:#Bf2044">Keep tide &amp;&#x0A;time</span></p></body>'
    if bad=='label':rc=rc.replace('time','height')
    if bad=='xml':rc=rc.replace('<p>','<note>')
    if bad=='text':phrase='Edited after signing off'
    flags=132 if bad=='locked'else 4
    border=1 if bad=='border'else 0
    safe='/A <<>>'if bad=='action'else''
    return obj(doc,(f'<</Type/Annot/Subtype/FreeText/F {flags}/P {ref(p.xref)}/Rect [256 490 416 516]'
        f'/T (Observer)/Contents {fitz.get_pdf_str(phrase)}/RC {fitz.get_pdf_str(rc)}/BS<</W {border}>>'
        '/DA (0 0 0 rg /Helvetica 12 Tf)/DS (Sample)/TrnCustomData (do-not-copy)'
        f'/AP<</N {ref(ap)}>>{safe}>>'))

def line(doc,p,y,kind,bad=''):
    mac=kind!='win'
    symbol="Tide’s"if kind!='win'else"Foam—line"
    encoded=symbol.encode('mac_roman'if mac else'cp1252')
    if bad=='apostrophe':encoded=b"Tide's"
    if bad=='body':symbol='Wave’s'
    if bad=='wrong-encoding':mac=not mac
    family='Courier'if bad=='font'else'Helvetica'
    enc='MacRomanEncoding'if mac else'WinAnsiEncoding'
    font=obj(doc,f'<</Type/Font/Subtype/Type1/BaseFont/{family}/Encoding/{enc}>>')
    if kind=='hex':token=b'<'+encoded.hex().encode()+b'>'
    elif kind=='oct':token=b'('+encoded.replace(b'\xd5',b'\\325')+b')'
    else:token=b'('+encoded+b')'
    stream=(b'1 0 0 1 0 0 cm q BT /DeviceRGB CS 1 0 0 SCN /DeviceRGB cs 1 0 0 scn /Normal 14 Tf '+
            f'1 0 0 1 256 {y+6} Tm '.encode()+token+b'Tj ET Q')
    rect=f'[256 {y} 416 {y+25}]'
    ap=obj(doc,f'<</Type/XObject/Subtype/Form/BBox{rect}/Resources<</Font<</Normal {ref(font)}>>>>>>',stream)
    return obj(doc,f'<</Type/Annot/Subtype/FreeText/IT/FreeTextTypewriter/F 4/P {ref(p.xref)}/Rect{rect}/C [1 0 0]'
               f'/T (Observer)/Contents {fitz.get_pdf_str(symbol)}/AP<</N {ref(ap)}>>>>')

def build():
    home.mkdir(exist_ok=True,parents=True)
    def write(d,n):
        (home/(n+'.pdf')).write_bytes(d.tobytes(garbage=3,deflate=True,no_new_id=True))
        d.close()
    def join(d,p,q): d.xref_set_key(p.xref,'Annots','['+' '.join(map(ref,q))+']')
    for k,o in [('clean',[1]),('after',[3,2,1]),('twin',[1,2,1]),('changed',[3,2])]:
        doc=fitz.open()
        for n in o:sheet(doc,n)
        write(doc,k)
    for k in ['good','part']+negatives:
        d=fitz.open();p=sheet(d)
        if k in ['good','part']:
            keys=[picture(d,p)]+[line(d,p,416-j*54,t)for j,t in enumerate(['raw','hex','oct','win'])]
            if k=='part':keys.append(picture(d,p,'label'))
        elif k in ['font','wrong-encoding','apostrophe','body']:keys=[line(d,p,416,'raw',k)]
        else:keys=[picture(d,p,k)]
        join(d,p,keys);write(d,k)
    (home/'cases.json').write_text(json.dumps(negatives),encoding='ascii')

def audit():
    for trial in ['clean','after','part']:
        with fitz.open(home/(trial+'-out.pdf'))as d,fitz.open(home/'good.pdf')as orig:
            sheet_no=2 if trial=='after'else 0
            p=d[sheet_no];q=orig[0]
            got=list(p.annots())
            assert len(got)==5 and all(a.type[1]=='FreeText'for a in got)
            assert all(not list(page.annots())for page in d if page.number!=sheet_no)
            assert [a.info['content']for a in got]==[a.info['content']for a in q.annots()]
            for a in got:
                assert a.info['title']=='Observer' and d.xref_get_key(a.xref,'DA')[0]=='string'
                assert not {'DS','RC','TrnCustomData','A','AA'}&set(d.xref_get_keys(a.xref))
            def samples(doc,at):
                form=int(doc.xref_get_key(at,'AP/N')[1].split()[0])
                key=next(iter(re.findall(r'/Im\d+\s+(\d+) 0 R',doc.xref_get_key(form,'Resources')[1])))
                return doc.xref_stream(int(key)),doc.xref_stream(int(doc.xref_get_key(int(key),'SMask')[1].split()[0]))
            rgb,alpha=samples(d,got[0].xref)
            before,mask=samples(orig,next(q.annots()).xref)
            assert alpha==mask and len(rgb)==len(before)==len(mask)*3
            for k,x in enumerate(alpha):
                s=slice(k*3,k*3+3)
                assert rgb[s]==(before[s]if x else b'\0\0\0')
            for mag in [2,3]:
                def render(g,annot):return g.get_pixmap(matrix=fitz.Matrix(mag,mag),annots=annot).samples
                assert render(p,False)==render(q,False)
                assert render(p,True)==render(q,True)
            assert b'do-not-copy'not in d.tobytes()
            for idx,a in enumerate(got):
                a.set_info(content='After edit '+str(idx))
            with fitz.open(stream=d.tobytes(),filetype='pdf')as reread:
                assert [v.info['content']for v in reread[sheet_no].annots()]==['After edit '+str(i)for i in range(5)]
            print(trial,len(got),'text, appearance, editable value, alpha and pixel checks passed')
if __name__=='__main__':
    if '--check'in sys.argv:audit()
    else:build()
