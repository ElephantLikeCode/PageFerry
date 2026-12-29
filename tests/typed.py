"""Fixtures for plain typed PDF notes on strictly preserved backgrounds.
The twins deliberately have identical appearance. Additional controls change
only one digit, a property, or a resource. Do not change the triples when
testing another release. No system fonts or private files required.
"""
import argparse,json,hashlib
from pathlib import Path
from collections import Counter
import fitz
HOME=Path("qa/typed")
def put(home,name,doc):
    f=home/(name+'.pdf')
    f.write_bytes(doc.tobytes(deflate=True,garbage=3,no_new_id=True))
def txt(p,box,label,author='Observer',size=14,font="helv",q=0,color=(.04,.25,.54)):
    item=p.add_freetext_annot(box,label,fontsize=size,fontname=font,text_color=color,align=q)
    item.set_info(title=author,subject='Field note',content=label)
    item.update()
    return item
def build():
    HOME.mkdir(exist_ok=True,parents=True)
    doc=fitz.open()
    for i in range(5):
        p=doc.new_page(width=450,height=640)
        p.insert_text((34,59),['Tidal pool','Creek','Willow','Field survey','Stations'][i],fontsize=23)
        p.insert_text((34,100),'Survey notes for the eastern region. Keep the tide gauge values with the map.',fontsize=10)
        p.insert_text((34,130),'Compare readings at low water with the original data from the spring.',fontsize=10)
        p.draw_rect((34,213,391,295),color=(0,.31,.52))
        for j in range(i+1):p.draw_line((50+7*j,300),(68+j*12,410),color=(1,.55,.25),width=2)
        p.insert_text((312,501),'Day '+str(i+1)+' of 5')
        p.insert_text((38,566),'Estuary Survey   /   '+str(i+1))
    cases={
      'shift':[None,4,1,3,0,2],
      'still':[0,1,2,3,4],
      'twins':[4,0,0,2,2],
      'variant':[None,4,1,3,0,2],
      'existing':[None,4,1,3,0,2]
    }
    for k,order in cases.items():
        with fitz.open() as t:
            for i in order:
                if i is None:t.new_page(width=510,height=780).insert_text((50,87),'New edition')
                else:t.insert_pdf(doc,from_page=i,to_page=i,links=False,annots=False,widgets=False)
            if k=='variant':t[4].insert_text((372,485),'7',fontsize=6)
            if k=='existing':txt(t[4],(90,196,350,225),'Already here')
            put(HOME,k,t)
    records=[]
    for i,p in enumerate(doc):
        for j,(font,q)in enumerate([('helv',0),('cour',1),('tiro',2)]):
            k=i*3+j
            text=['Note #%02d, 1.93 m at high water.'%k,'No. %02d (west)\nReturn tomorrow'%k,'#%02d  Rise: +2.3 m'%k][j]
            y=[148,254,420][j]
            a=txt(p,(43,y,380,y+49),text,font=font,q=q)
            doc.xref_set_key(a.xref,'NM',fitz.get_pdf_str('Box%02d'%k))
            if i==2 and j==0:
                doc.xref_set_key(a.xref,'RC',fitz.get_pdf_str('<body><p>'+text+'</p></body>'))
            records.append((i,text))
    put(HOME,'source',doc)
    with fitz.open()as pair:
        for j in range(2):pair.insert_pdf(doc,from_page=0,to_page=0,widgets=False,links=False)
        put(HOME,'repeated',pair)
    with fitz.open()as t:
        t.insert_pdf(doc,from_page=0,to_page=0,annots=False,widgets=False,links=False)
        a=txt(t[0],(40,155,390,195),'Text matrix')
        base=t.tobytes(deflate=True,garbage=3)
    def alter(which,i):
        with fitz.open(stream=base,filetype='pdf')as d:
            p=d[0];a=next(p.annots());oid=a.xref
            stream=int(d.xref_get_key(oid,'AP/N')[1].split()[0])
            ann=lambda key,value:d.xref_set_key(oid,key,value)
            if which=='locked':ann('F','708')
            elif which=='hidden':ann('F','2')
            elif which=='noap':ann('AP','null')
            elif which=='escape':ann('DA',fitz.get_pdf_str('/AB#00C 12 Tf 0 g'))
            elif which=='slash':ann('DA',fitz.get_pdf_str('/AB#2F 12 Tf 0 g'))
            elif which=='bad_da':ann('DA',fitz.get_pdf_str('/Helv 12 Tf /Z Do'))
            elif which=='callout':ann('IT','/FreeTextCallout');ann('CL','[1 2 3 4]')
            elif which=='alternate':ann('AP/R',str(stream)+' 0 R')
            elif which=='note':ann('Contents',fitz.get_pdf_str(''))
            elif which=='rotated':ann('Rotate','90')
            elif which=='layer':ann('OC','<< /Type /OCG /Name (Layer) >>')
            elif which=='wrong_box':ann('Rect','[-200 100 -80 185]')
            elif which=='incomplete':d.update_stream(stream,b'q BT')
            elif which.startswith('family_'):
                fs=int(d.xref_get_key(stream,'Resources/Font/Helv')[1].split()[0])
                kind=which.split('_')[1]
                bad={'control':'Bad#20Name#09','delimiter':'Font#20With#2FTag','long':'X'+('#20Z'*47),'hash':'Family#20#2320Y'}[kind]
                d.xref_set_key(fs,'BaseFont','/'+bad)
            elif which=='font':d.xref_set_key(stream,'Resources/Font','<< >>')
            elif which=='invalid':d.update_stream(stream,d.xref_stream(stream)+b'\n/bad Do')
            elif which=='reply':
                reply=p.add_text_annot((320,200),'Reply')
                reply.set_irt_xref(oid)
            else:raise ValueError(which)
            put(HOME,'veto-'+which,d)
    negatives='locked hidden noap escape slash bad_da callout alternate note rotated layer wrong_box incomplete font invalid reply family_control family_delimiter family_long family_hash'.split()
    for i,k in enumerate(negatives):alter(k,i)
    with fitz.open(stream=base,filetype='pdf')as d:
        p=d[0]
        a=next(p.annots())
        d.xref_set_key(a.xref,'DA',fitz.get_pdf_str('/Test#20Name 13 Tf 0 g'))
        b=txt(p,(60,240,400,277),'No appearance')
        d.xref_set_key(b.xref,'AP','null')
        c=txt(p,(40,360,390,389),'Still eligible')
        d.xref_set_key(c.xref,'DA',fitz.get_pdf_str('/#E4#B9#A6 12 Tf 0 g'))
        # A reader can filter a C0 separator for its UI without changing
        # the raw text. Verify the stored value from an independent engine.
        x=txt(p,(40,432,344,463),'Red marker')
        d.xref_set_key(x.xref,'Contents','<FEFF'+('Red'+chr(7)+' marker').encode("utf-16-be").hex()+'>')
        put(HOME,'mixed',d)
    with fitz.open()as d:
        d.insert_pdf(doc,from_page=1,to_page=1,annots=False,links=False,widgets=False)
        p=d[0]
        txt(p,(36,152,416,228),'采样点 2，留意水温和盐度。\nCheck on Tuesday.',author='林',q=0)
        txt(p,(36,300,416,358),'水温 23.5 °C',author='Chen',q=1)
        put(HOME,'script',d)
    # Keep the positive form intact. Vary a single aspect of an otherwise
    # usable font dictionary. No system fonts or network resources needed.
    for veto in ['cff_version','cff_length','cff_index','cff_type','font_tag','inline_name','unknown_kind']:
        with fitz.open(HOME/'script.pdf')as d:
            p=d[0];hold=[item.xref for item in p.annots()]
            if veto=='inline_name':
                p.delete_annot(p.load_annot(hold[0]))
                target=next(k for k in range(1,d.xref_length())if d.xref_get_key(k,'FontName')==('string','Mincho'))
                d.xref_set_key(target,'FontName','(Different)')
            else:
                p.delete_annot(p.load_annot(hold[1]))
                target=next(k for k in range(1,d.xref_length())if d.xref_get_key(k,'Subtype')==('name','/CIDFontType0C'))
                values=d.xref_stream(target)
                if veto=='cff_version':d.update_stream(target,b'\2'+values[1:])
                elif veto=='cff_index':d.update_stream(target,values[:6]+b'\5'+values[7:])
                elif veto=='cff_length':d.xref_set_key(target,'Length1',str(len(values)+10))
                elif veto=='cff_type':d.xref_set_key(target,'Subtype','/OpenType')
                elif veto=='font_tag':d.xref_set_key(target,'Metadata','<< >>')
                elif veto=='unknown_kind':d.xref_set_key(target,'Subtype','/Type1C')
            put(HOME,'veto-'+veto,d)
            negatives.append(veto)
    (HOME/'index.json').write_text(json.dumps(dict(items=records,cases=cases,negative=negatives)),encoding='utf8')
    print('15 ordinary text boxes, 5 arrangements, 27 vetoes, mixed page with 2 escaped names, a control character and 1 missing appearance.')
def verify():
    spec=json.loads((HOME/'index.json').read_text())
    def identity(a):return (a.type[1],a.info['content'],a.info['title'],tuple(round(k,3)for k in a.rect))
    def pix(p,scale):
        z=p.get_pixmap(annots=True,alpha=True,matrix=fitz.Matrix(scale,scale))
        return z.width,z.height,hashlib.sha256(z.samples).digest()
    with fitz.open(HOME/'mixed.pdf')as src,fitz.open(HOME/'mixed-out.pdf')as out:
        a,b=src[0],out[0]
        assert [t.info['content']for t in b.annots()]==['Text matrix','Still eligible','Red'+chr(7)+' marker']
        for page in list(out)[1:]:assert not list(page.annots())
        assert [identity(t) for t in a.annots() if t.info['content']!='No appearance']==[identity(t) for t in b.annots()]
        assert [t.get_pixmap(alpha=True).samples for t in a.annots()if t.info['content']!='No appearance']==[t.get_pixmap(alpha=True).samples for t in b.annots()]
    with fitz.open(HOME/'script.pdf')as src,fitz.open(HOME/'script-out.pdf')as out:
        a,b=src[0],out[2]
        assert len(list(a.annots()))==len(list(b.annots()))==2
        assert [identity(t)for t in a.annots()]==[identity(t)for t in b.annots()]
        assert all(not list(p.annots())for p in out if p.number!=2)
        assert all(pix(a,scale)==pix(b,scale)for scale in (1,2))
        assert len(out.tobytes()) < 2*len(src.tobytes())+65536
    expected=Counter();checks=2
    with fitz.open(HOME/'source.pdf')as src:
        assert len(src)==5
        for k,order in spec['cases'].items():
            with fitz.open(HOME/(k+'.pdf'))as before,fitz.open(HOME/(k+'-out.pdf'))as output:
                assert len(before)==len(output)==len(order)
                for j,i in enumerate(order):
                    existing=Counter(identity(x)for x in before[j].annots())
                    actual=Counter(identity(x)for x in output[j].annots())
                    carry=i is not None and order.count(i)==1 and not(i==0 and k in ('variant','existing'))
                    expected=existing+(Counter(identity(x)for x in src[i].annots())if carry else Counter())
                    assert expected==actual,(k,j,expected-actual,actual-expected)
                    for a in output[j].annots():
                        assert a.type[1]=='FreeText' and a.info.get('content')
                        assert output.xref_get_key(a.xref,'AP/N')[0]=='xref'
                        assert output.xref_get_key(a.xref,'DA')[0]=='string'
                        assert all(output.xref_get_key(a.xref,key)[0]=='null'for key in ('AA','A','FS','OC','RC'))
                    for scale in (1,2):
                        original=src[i]if carry else before[j]
                        assert pix(original,scale)==pix(output[j],scale),(k,j,scale)
                        checks+=1
    print('MuPDF: original type, wording, author, rectangle and appearance passed;',checks,'whole-page renders.')
if __name__=='__main__':
    arg=argparse.ArgumentParser();arg.add_argument('--check',action='store_true')
    verify()if arg.parse_args().check else build()
