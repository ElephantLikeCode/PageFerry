"""Single publisher cohort, a bilingual stress case, and unmodified public samples."""
from run import *
import shutil
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
assert DATA==HERE/'stationery'
ORIGINAL=HERE/'ft-originals'
def write(file,data):
    file.parent.mkdir(exist_ok=True,parents=True)
    if not file.exists():file.write_bytes(data)
    assert data==file.read_bytes()
def record(file,obj):
    write(file,(json.dumps(obj,separators=(',',':'),sort_keys=True,ensure_ascii=True)+'\n').encode('ascii'))
def serialize(d):return d.tobytes(deflate=True,garbage=3,no_new_id=True)
def note(p,rect,text,font,size,color,title):
    item=p.add_freetext_annot(rect,text,fontsize=size,fontname=font,text_color=color,align=0)
    item.set_info(title=title,content=text,subject='Field note')
    item.update()
def draw(k):
    assert k in ('bulk','two')
    sea=(.09,.27,.4);blue=(.04,.3,.68);rust=(.71,.21,.05);teal=(0,.42,.32)
    with fitz.open()as doc:
        for i in range(20 if k=='bulk'else 2):
            p=doc.new_page(width=560,height=760)
            n=15 if k=='bulk'else 8-i
            rowH=36 if k=='bulk'else 67
            p.draw_line((36,50),(524,50),color=sea,width=2)
            p.insert_text((36,38),'ESTUARY OBSERVATORY    /    FIELD SERIES     '+('A' if k=='bulk'else 'B'),color=sea,fontsize=10)
            p.insert_text((465,38),'TIDE    %02d'%(i+1),color=sea,fontsize=10,fontname='hebo')
            sector=['Willow Bend','Heron Bay','Cedar Flats','North Jetty','East Marsh'][i%5]
            p.insert_text((36,92),sector+'    /    Station %02d'%(i+1),fontsize=26,fontname="tiro",color=sea)
            p.insert_text((36,116),'Water samples taken at the same position, two hours before high tide.'if k=='bulk'else '潮水记录    水位变化和现场备注，单位为米。',fontname="helv" if k=='bulk'else 'china-s',fontsize=11,color=sea)
            p.draw_rect((36,131,524,151),color=None,fill=(.9,.94,.96))
            for x,word in [(44,'LOCAL TIME'),(138,'LEVEL'),(215,'FIELD NOTES')]:p.insert_text((x,145),word,fontsize=8,fontname='hebo',color=sea)
            for j in range(n):
                y=154+rowH*j
                tag=15*i+j+1 if k=='bulk'else i*8+j+1
                level=80+(tag*97+43)%231
                p.insert_text((44,y+21),'%02d:%02d'%(6+j//2,(30*j+i)%60),fontsize=11,color=sea)
                p.insert_text((138,y+21),'%.2f m'%(level/100),fontsize=11,color=sea)
                p.draw_line((36,y+rowH),(524,y+rowH),color=(.75,.8,.85),width=.45)
                x=215;size=11
                if k=='bulk':
                    font=['helv','tiro','cour'][j%3]
                    comment='Sample %03d   %s'%(tag,['A clear reading.','Waves near the pier.','Check on the next tide.','Weak current (south).','Staff still in sight.'][tag%5])
                else:
                    font='helv'
                    comment='第 %02d 次观测，%s\nStation %02d    %.2f m'%(tag,['河岸可见','水位读数待复测','中段风浪较大'][tag%3],i+1,level/100)
                    size=12
                note(p,(x,y+8,518,y+rowH-2),comment,font,size,[teal,rust,blue][j%3],['R. Lin','M. Scott','E. Brown'][j%3])
            p.insert_text((36,727),'ESTUARY OBSERVATORY     /     SIMULATED FIELD NOTES',fontsize=8,color=sea)
            p.insert_text((484,727),('%02d'% (i+1))+' / '+('20'if k=='bulk'else '02'),fontsize=9,color=sea)
        return serialize(doc)
def cover(doc,k):
    p=doc.new_page(width=560,height=760)
    blue=(.05,.24,.38)
    p.draw_rect((35,40,525,195),color=None,fill=blue)
    p.insert_text((50,75),'FIELD SERIES     /     %s'%k.upper(),fontname='hebo',fontsize=11,color=(1,1,1))
    p.insert_text((50,160),'The estuary',fontname="tiro",fontsize=49,color=(1,1,1))
    p.insert_text((36,258),'Survey archive     /     Table of observations',fontsize=20,fontname='tiro',color=blue)
    p.insert_text((36,300),'A separate sheet for each visit. Keep the handwritten and typed remarks on the original table.',fontsize=11,color=blue)
    p.draw_line((36,704),(524,704),color=blue,width=2)
    p.insert_text((36,727),'ESTUARY OBSERVATORY    /    SIMULATION',fontsize=10,color=blue)
def image(p):
    pix=p.get_pixmap(alpha=False,annots=False)
    return (pix.width,pix.height,digest(pix.samples))
def build():
    recordset=read(ORIGINAL/'originals.json')
    assert [v['record']['sha']for v in recordset]==["771fb9f93287a7055a148adeebc79a09da307134","567000948ec94a2c2c8e35530ca090e76cd8a7af","c4ff346c025124fc3c33a9cbba15d605e108843b","fae38674f983f12dcbd8b5e7e4bf817336d6e457","b6a75c1692f6a17ec535d5fbe7754b59d4f4ddc3"]
    samples=[]
    for v in recordset:
        source=ORIGINAL/(v['name']+'.pdf')
        assert source.parent==ORIGINAL and not source.is_symlink() and sha(source)==v['pdf']
        content=source.read_bytes()
        assert hashlib.sha1(('blob %d\0'%len(content)).encode('ascii')+content).hexdigest()==v['record']['sha']
        samples.append((v['name'],content,'public',v['summary']['ft']))
    for name,n in [('bulk',300),('two',15)]:samples.append((name,draw(name),name,n))
    manifest={}
    for k,data,group,expected in samples:
        with fitz.open(stream=data,filetype='pdf')as a:
            stats=Counter(x.type[1] for p in a for x in p.annots())
            assert stats==Counter(FreeText=expected),stats
            img=[image(p)for p in a]
            pages=list(range(len(a)))
            layouts={'still':pages,'move':[None]+pages[::-1],'twice':[None]+[i for i in pages[::-1]for _ in range(2)],'gone':[None]}
            for mode,order in layouts.items():
                folder=DATA/'pairs'/(k+'-'+mode)
                base=folder/'old.pdf';target=folder/'new.pdf'
                write(base,data)
                if group=='public'and mode!='gone':
                    # Keep the page transparency group. insert_pdf drops it in
                    # one source. Work only on the upstream one-page copies.
                    with fitz.open(stream=data,filetype='pdf')as b:
                        assert len(b)==1
                        b.xref_set_key(b[0].xref,'Annots','null')
                        if None in order:
                            cover(b,k)
                            b.select([j if j is not None else 1 for j in order])
                        write(target,serialize(b))
                else:
                    with fitz.open()as b:
                        for j in order:
                            if j is None:cover(b,k)
                            else:b.insert_pdf(a,from_page=j,to_page=j,links=False,annots=False,widgets=False)
                        write(target,serialize(b))
                with fitz.open(target)as z:
                    assert len(z)==len(order) and not any(list(p.annots())for p in z)
                    mismatch=sum(image(z[i])!=img[j]for i,j in enumerate(order)if j!=None)
                assert not mismatch
                lock=dict(group='controls',personal=False,split='boxes',n=expected,pages=len(a),input_sha256=[sha(base),sha(target)],
                       name=k,panel=group,mode=mode,layout=order,changed_background=mismatch)
                record(folder/'lock.json',lock)
                manifest[folder.name]=lock
            print(k,stats,'mismatch',sum(l['changed_background'] for l in manifest.values()if l['name']==k),flush=True)
    assert len(manifest)==28 and sum(l['n']for l in manifest.values())==1304
    record(DATA/'inputs.json',manifest)
    print('catalogue',sha(DATA/'inputs.json'))
if __name__=='__main__':build()
