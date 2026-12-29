"""Construct two independent page-mapping scenarios for PUBLIC handwriting.
Every workbook is a generated illustration. Preserve the CC BY credit.
Run before starting the output adapters.
"""
from pen_decode import *
from collections import Counter,defaultdict
import fitz,math,random,gc
from native_pairs import scan,same
ACTUAL='ddb1c19e277a56c7ffe682cc024d6ab73696f9adcc1643ef9ed5aa753007e081'
P=Path(__file__).resolve().parent
APP=BASE.parent
def sha(f):return digest(f.read_bytes())
def samples():
    data=unpack(acquire())
    assert digest(data)==ACTUAL
    records=defaultdict(dict);parts=0
    for u in data.decode('ascii').split('.SEGMENT')[1:]:
        label,writer,num=map(int,re.search(r'\.COMMENT +(\d+) +(\d+) +(\d+)',u).groups())
        assert 0<=label<=9 and 1<=writer<=14 and 0<=num<=250
        paths=[]
        for s in re.findall(r'\.PEN_DOWN\s*(.*?)\s*\.PEN_UP',u,re.S):
            pts=[tuple(map(int,t.split()))for t in s.splitlines()if t.strip()]
            assert pts and all(len(v)==2 and all(abs(k)<20000 for k in v)for v in pts)
            paths.append(pts);parts+=1
        assert paths and num not in records[writer]
        records[writer][num]=paths
    assert len(records)==14 and parts==4257 and sum(map(len,records.values()))==3498
    return {k:[v[n]for n in sorted(v)]for k,v in records.items()}
def place(ink,x,y,w=35,h=44):
    pts=[pt for path in ink for pt in path]
    xs,ys=zip(*pts)
    mid=(max(xs)+min(xs))/2,(max(ys)+min(ys))/2
    scale=min(w/max(max(xs)-min(xs),1),h/max(max(ys)-min(ys),1))
    return [[(x+(u-mid[0])*scale,y-(v-mid[1])*scale)for u,v in stroke]for stroke in ink]
FORE=(.07,.145,.2);accent=(.02,.36,.32);soft=(.80,.84,.83);coral=(.72,.2,.08)
def txt(p,x,y,s,size=10,fg=FORE,face='helv'):
    p.insert_text((x,y),s,fontsize=size,color=fg,fontname=face)
def line(p,x,y,u,v,w=.8,c=soft):
    p.draw_line((x,y),(u,v),color=c,width=w)
def note(p,x,y,s):
    txt(p,x,y,s,8,accent,'hebo')
def label(page):
    return ['SALT MARSH','SAND DUNES','RIVER BEND','NORTH SOUND','REEF EDGE'][page%5]
def kind(i):
    if i in (20,21):return 'ruled'
    if i in (4,9,14,19,24):return 'raster'
    if i in (3,8,13,18,23):return 'graphic'
    if i in (2,7,12,17,22):return 'shared_text'
    return 'text'
def stock(doc,i,writer):
    p=doc.new_page(width=560,height=760)
    family=kind(i)
    simple=family in ('graphic','ruled')
    common=family=='shared_text'
    if not simple:
        note(p,36,47,'LOW TIDE     /     OBSERVATION BOOKS                              FIELD SERIES                              10 READINGS')
        line(p,36,60,524,60,1,accent)
        txt(p,35,103,'Instrument checks'if common else label(i).title(),27,FORE,'tiro')
        txt(p,36,126,'Read the graduated scale from the bottom up. Enter one digit per box.',11,FORE)
        txt(p,409,99,'SET    --'if common else 'SET    %02d.%02d'%(writer,i+1),11,accent,'cour')
    line(p,37,157,523,157,1.1,FORE)
    for k in range(10):
        x=37+(k%2)*248;y=171+(k//2)*100
        if not simple:
            note(p,x,y+13,('%02d     /     '%(k+1))+('WATER LEVEL' if k%2 else 'DEPTH'))
        p.draw_rect((x+163,y+11,x+223,y+76),width=.65,color=soft)
        line(p,x,y+83,x+225,y+83)
        if family!='ruled':
            phase=31*i+7*writer+13*k+1
            for t in range(9):
                u=x+3+t*16
                height=6+((phase*(t+2)*(t+1)+5*t*i+13*t+17*k)%34)
                p.draw_rect((u,y+70-height,u+10,y+70),color=None,fill=accent if t%3 else coral,width=0)
        else:line(p,x,y+58,x+139,y+58)
    line(p,37,690,523,690,1,FORE)
    if not simple:
        txt(p,36,712,'Source strokes adapted from UCI Pen Digits (1996)   /   CC BY 4.0   /   doi.org/10.24432/C5MG6K',8,FORE)
    return p
def base_doc(writer):
    doc=fitz.open()
    for i in range(25):
        if kind(i)=='raster':
            with fitz.open()as src:
                q=stock(src,i,writer);pix=q.get_pixmap(matrix=fitz.Matrix(1.15,1.15))
                p=doc.new_page(width=560,height=760)
                p.insert_image(p.rect,pixmap=pix,keep_proportion=False)
        else:p=stock(doc,i,writer)
    return doc
def rot(i):return {1:90,7:180,13:270,19:90,23:180,24:270}.get(i,0)
def pdfbytes(doc):
    doc.set_metadata({'title':'Low Tide / handwritten readings','author':'Workbook generated for PageFerry. Pen data by E. Alpaydin and F. Alimoglu, 1996.',
        'subject':'Adapted stroke positions and colours from UCI Pen-Based Recognition of Handwritten Digits, https://doi.org/10.24432/C5MG6K. CC BY 4.0, https://creativecommons.org/licenses/by/4.0/'})
    return doc.tobytes(no_new_id=True,deflate=True,garbage=3)
def oldpaper(book,rows):
    doc=fitz.open(stream=book,filetype='pdf')
    truth={}
    for j,ink in enumerate(rows):
        i,k=divmod(j,10);page=doc[i]
        pts=place(ink,37+(k%2)*248+193,171+(k//2)*100+43)
        a=page.add_ink_annot(pts)
        key='case-%04d'%(j+1)
        a.set_info(title='Reader',content=key)
        a.set_colors(stroke=[(.07,.13,.48),(.54,.08,.17),(.1,.08,.15)][(j//3)%3])
        a.set_border(width=(1,1.4,1.8)[j%3])
        a.set_opacity(.8 if j%4==0 else 1);a.update()
        truth[key]=(i,[[v for xy in line for v in xy]for line in pts])
    for i,page in enumerate(doc):page.set_rotation(rot(i))
    raw=pdfbytes(doc);doc.close()
    with fitz.open(stream=raw,filetype='pdf')as test:
        marks=scan(test)
        assert len(marks)==len(rows)==len(truth)
        for m in marks:
            p,coords=truth[m['msg']]
            assert m['page']==p and m['kind']=='Ink'and same(m['pts'],coords,.002)
    return raw
def cover(p):
    p.draw_rect((0,0,560,760),fill=FORE, color=None)
    white=(1,1,1);ink=(.65,.87,.75)
    txt(p,45,83,'FIELD SERIES      /      WORKBOOK',11,ink,'hebo')
    txt(p,42,212,'Low tide',64,white,'tiro')
    txt(p,45,245,'Ten readings at each station',15,ink)
    for i in range(10):
        x=48+45*i
        p.draw_rect((x,462-(13*i*i+8*i)%145,x+25,464),fill=ink if i%3 else (.97,.55,.3),color=None)
    for j,t in enumerate(['Handwriting adapted from Pen-Based Recognition of Handwritten Digits.', 
       'E. Alpaydin & F. Alimoglu (1996)   /   UCI Machine Learning Repository',
       'Source   https://doi.org/10.24432/C5MG6K',
       'Licence   CC BY 4.0   /   https://creativecommons.org/licenses/by/4.0/',
       'Digit strokes scaled, moved and recoloured. All pages and edits are fictional.']):
        txt(p,46,595+j*20,t,10,white)
def policy(i):
    if i in (20,21):return 'repeated'
    # Balanced across page types, fixed before running any algorithm.
    return 'drop'if i in (0,7,13,19)else'double'if i in (1,2,8,14)else'changed'if i in (4,5,12,18,24)else'keep'
def revised(blob,writer,mode):
    with fitz.open(stream=blob,filetype='pdf')as source,fitz.open()as doc:
        seq=list(range(25));labels=['keep']*25
        if mode=='stress':
            labels=list(map(policy,seq))
            seq=[i for i in seq for _ in range(2 if labels[i]=='double'else 0 if labels[i]=='drop'else 1)]
            random.Random(1731+writer).shuffle(seq)
        cover(doc.new_page(width=560,height=760))
        for j,i in enumerate(seq):
            doc.insert_pdf(source,from_page=i,to_page=i,annots=False,links=False)
            p=doc[j+1]
            if labels[i]=='changed':
                # A visible scale correction. Some changes have no text.
                p.draw_rect((35,191,191,242),color=None,fill=(.98,.95,.84))
                line(p,44,220,182,220,9,coral)
                if i==5:txt(p,49,209,'Corrected reading',9,coral)
            p.set_rotation(rot(i))
        return pdfbytes(doc),[-1]+seq,labels
def pixels(p):
    img=p.get_pixmap(matrix=fitz.Matrix(.84,.84),annots=False)
    return digest(img.samples)
def write_pdf(path,data):
    if path.exists():assert sha(path)==digest(data)
    else:path.write_bytes(data)
def build():
    units=samples()
    destination=BASE/'pairs'
    destination.mkdir(exist_ok=True)
    records={};all_=Counter()
    for w,rows in sorted(units.items()):
        with base_doc(w)as src:blob=pdfbytes(src)
        old=oldpaper(blob,rows)
        with fitz.open(stream=old,filetype='pdf')as doc:
            checks=[pixels(p)for p in doc]
            assert checks[20]==checks[21]and len(set(checks))==24
        for code,mode in [('F','front'),('S','stress')]:
            key='mzP'+code+'%02d'%w
            root=destination/key
            root.mkdir(exist_ok=True)
            new,seq,labs=revised(blob,w,mode)
            with fitz.open(stream=new,filetype='pdf')as target:
                images=[pixels(p)for p in target]
                assert len(target)==26 and not any(list(p.annots())for p in target)
                for i,label in enumerate(labs):
                    n=images.count(checks[i])
                    expect=2 if i in (20,21)or label=='double'else 0 if label in ('changed','drop')else 1
                    assert n==expect,(key,i,label,n,expect)
            write_pdf(root/'old.pdf',old);write_pdf(root/'new.pdf',new)
            put(root/'lookup.json',seq)
            meta=dict(n=len(rows),key=key,group='controls',split='ink'+mode,personal=False,input_sha256=[digest(old),digest(new)],
                 map=sha(root/'lookup.json'),sheets=labs,counts=dict(Counter(labs[j//10]for j in range(len(rows)))),
                 lanes=[kind(i)for i in range(25)],rotations=list(map(rot,range(25))),
                 strokes=sum(map(len,rows)),vertices=sum(sum(map(len,x))for x in rows))
            put(root/'lock.json',meta)
            records[key]=meta;all_.update(meta['counts'])
            print(key,meta['n'],meta['counts'],flush=True)
            fitz.TOOLS.store_shrink(90);gc.collect()
    put(BASE/'catalogue.json',records)
    assert len(records)==28 and sum(all_.values())==6996
    print('groups',len(records),dict(all_))
if __name__=='__main__':build()
