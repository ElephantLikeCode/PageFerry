"""A page with text styles, a real callout arrow, a line endpoint and safety vetoes."""
from pathlib import Path
import fitz,sys
root=Path('qa/callouts')
root.mkdir(exist_ok=True,parents=True)
def generate():
    a=fitz.open()
    for i,label in enumerate(['Marsh birds','Creek plants']):
        p=a.new_page(width=520,height=716)
        p.insert_text((43,53),label,fontsize=18)
        p.insert_text((43,82),('Etchings by the path. 'if not i else'Study by the bridge. ')+'Mark the location of the first and last samples.',fontsize=11)
        p.insert_text((43,111),'The sketch and note should always refer to the same branch of the river.',fontsize=11)
        p.draw_line((60,155),(396,173),color=(.55,.42,.09))
    with fitz.open()as target:
        target.new_page(width=520,height=716).insert_text((43,62),'New cover')
        for i in (1,0):target.insert_pdf(a,from_page=i,to_page=i)
        (root/'target.pdf').write_bytes(target.tobytes(garbage=2,deflate=True,no_new_id=True))
    for j,label in enumerate(['Tide at noon','Tide at dusk']):
        p=a[j]
        for i,mode in enumerate(['dormant','arrow','active-no-line','wrong-intent','outside','flat-line','bad-ending','bad-inset','locked']):
            y=188+i*54
            name=label+' '+mode
            obj=p.add_freetext_annot((45,y,428,y+44),name,fontsize=11,fontname='helv',text_color=(.2,.24,.5))
            obj.set_info(title='Harbor',content=name)
            obj.update()
            x=obj.xref
            z=lambda k,s:a.xref_set_key(x,k,s)
            ap=int(a.xref_get_key(x,'AP/N')[1].split()[0])
            if mode!='dormant':
                z('IT','/FreeTextCallout'if mode!='wrong-intent'else'/Other')
                z('RD','[61 0 0 0]'if mode!='bad-inset'else'[426 0 0 0]')
                base=716-(y+44)
                z('CL','[%d %d 90 %d 106 %d]'%((3 if mode=='outside'else 52),base+7,base+25,base+25))
                if mode=='flat-line':z('CL','[52 %d 52 %d]'%(base+7,base+7))
                if mode=='active-no-line':z('CL','null')
                if mode=='locked':z('F','132')
                a.update_stream(ap,('q 0.25 0.42 0.72 RG 1.5 w 7 7 m 45 25 l 61 25 l S 11 14 m 7 7 l 15 6 l S Q q 1 0 0 1 61 0 cm\n').encode()+a.xref_stream(ap)+b'\nQ')
            else:z('CL','null')
            z('LE','/OpenArrow'if mode!='bad-ending'else'/Broken')
        if j==0:
            obj=p.add_line_annot((65,194),(184,161))
            obj.set_info(title='Harbor',content='First sample')
            obj.set_line_ends(fitz.PDF_ANNOT_LE_NONE,fitz.PDF_ANNOT_LE_OPEN_ARROW)
            obj.update()
            a.xref_set_key(obj.xref,'IT','/LineArrow')
        else:
            obj=p.add_line_annot((62,194),(180,161))
            obj.set_info(title='Harbor',content='Dimension')
            obj.update()
            a.xref_set_key(obj.xref,'IT','/LineDimension')
    (root/'old.pdf').write_bytes(a.tobytes(no_new_id=True,garbage=2,deflate=True))
def rows(path):
    ret={}
    with fitz.open(path)as d:
        for p in d:
            for a in p.annots():
                t=a.info['content'];assert t not in ret
                data=[]
                for k in ('LE','IT','CL','RD'):
                    kind,value=d.xref_get_key(a.xref,k)
                    data.append((kind,value.replace(" ","")))
                pix=a.get_pixmap(matrix=fitz.Matrix(2,2),alpha=True)
                ret[t]=(p.number,a.type[1],a.info['title'],data,(pix.width,pix.height,pix.samples))
    return ret
def grade():
    a=rows(root/'old.pdf');b=rows(root/'out.pdf')
    expected={k for k in a if k.endswith((' arrow',' dormant'))or k=='First sample'}
    print(len(a),list(b))
    assert len(a)==20 and len(expected)==5 and set(b)==expected
    for key in expected:
        v=a[key];w=b[key]
        assert v[0]+w[0]==2 and v[1:4]==w[1:4],(key,v[:4],w[:4])
        assert v[4]==w[4]
    print('Five annotations match after transfer. Fifteen unsafe or unsupported objects left out.')
if __name__=='__main__':
    if len(sys.argv)>1:grade()
    else:generate()
