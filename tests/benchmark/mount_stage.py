"""Controlled printing changes on 44 selected slides, 11 independent UJI writers.
These inputs may be built only from the registered course materials.
"""
from uji_letters import *
from course_files import registration
from run import sha
from native_pairs import same,scan
from collections import Counter
import gc,fitz
DIR=Path(__file__).parent
ROOT=DIR/'wide'
groups=['stationary','wider','scaled','direct','print','mixed']
def pin(path,doc):
    assert path.resolve().is_relative_to(ROOT.resolve())and not path.is_symlink()
    data=doc if isinstance(doc,bytes)else(json.dumps(doc,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode()
    if not path.exists():
        path.parent.mkdir(exist_ok=True,parents=True)
        with path.open('xb')as f:f.write(data)
    assert sha(path)==h(data),path
def encode(doc):
    return doc.tobytes(garbage=3,deflate=True,no_new_id=True)
def sequence(text):
    rows=[]
    for group in text.split(b'.SEGMENT')[1:]:
        glyph=[]
        for t in re.findall(rb'\.PEN_DOWN(.*?)\.PEN_UP',group,re.S):
            pts=[tuple(map(int,line.split()))for line in t.splitlines()if line.strip()]
            assert len(pts)>=3 and all(len(x)==2 for x in pts)
            glyph.append(pts)
        assert len(glyph)==group.count(b'.PEN_DOWN')and glyph
        rows.append(glyph)
    assert len(rows)==124
    return rows
def handwriting(digits,rect,j):
    pts=[pt for stroke in digits for pt in stroke]
    xs,ys=zip(*pts)
    cx,cy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2
    t=min(rect.width*.056/max(1,max(xs)-min(xs)),rect.height*.09/max(1,max(ys)-min(ys)))
    x=rect.width*(j%6+.5)/6;y=rect.height*(j//6+.5)/6
    # UJI tablets and MuPDF both use a downward-positive second axis.
    return [[(x+(a-cx)*t,y+(b-cy)*t)for a,b in stroke]for stroke in digits]
def prepare(doc,indices,digits):
    counter=Counter()
    with fitz.open()as notes:
        for j in indices:
            p=doc[j]
            counter.update(t for x,t,_ in doc.page_annot_xrefs(j))
            notes.insert_pdf(doc,from_page=j,to_page=j,links=False,annots=False,widgets=False)
        assert len(notes)==4
        clean=encode(notes);gold={}
        bits=points=0
        for i,p in enumerate(notes):
            assert not p.rotation and p.mediabox==p.rect and not list(p.annots())and not list(p.widgets())
            for j in range(31):
                index=i*31+j
                m=handwriting(digits[index],p.rect,j)
                uid='case-%04d'%(index+1)
                a=p.add_ink_annot(m)
                a.set_info(title='Euclid Desk',content=uid)
                a.set_colors(stroke=[(.03,.15,.67),(.68,.06,.22),(.03,.40,.30)][j%3])
                a.set_border(width=[.7,1.2,1.7][(i*11+j)%3])
                a.set_opacity(.76 if index%2 else 1)
                a.update()
                gold[uid]=(i,[[q for point in path for q in point]for path in m])
                bits+=len(m);points+=sum(map(len,m))
        old=encode(notes)
    with fitz.open(stream=old,filetype='pdf')as f:
        seen=scan(f)
        assert len(seen)==len(gold)==124
        for m in seen:
            i,g=gold[m['msg']]
            assert m['page']==i and m['kind']=='Ink'and same(g,m['pts'],.002)
    return clean,old,bits,points,{str(k):v for k,v in counter.items()}
def matrix(d,doc,i,s,x,y,w,h):
    d.insert_pdf(doc,from_page=i,to_page=i,annots=False,widgets=False,links=False)
    p=d[-1]
    p.set_mediabox((0,0,w,h))
    obj=d.get_new_xref();d.update_object(obj,'<<>>')
    dy=h-y-doc[i].rect.height*s
    v=(f'q\n{s:.5f} 0 0 {s:.5f} {x:.5f} {dy:.5f} cm\n').encode()+doc[i].read_contents()+b'\nQ'
    d.update_stream(obj,v)
    p.set_contents(obj)
def compose(doc,kind,idx):
    roles=['keep']*4
    # Inputs are indexed by zero-based page. An entry -1 is never a source.
    steps=[(j,kind)for j in ([0,1,2,3]if kind=='stationary'else[2,0,3,1])]
    if kind=='mixed':
        q,r,s,t=[(idx+h)%4 for h in range(4)]
        roles[r]='drop';roles[s]='double';roles[t]='changed'
        steps=[(t,'edited'),(s,'stationary'),(q,'scaled'),(s,'small')]
    order=[-1];maps=[None]
    with fitz.open()as dest:
        dest.new_page(width=624,height=440).insert_text((65,123),'Reading copy  /  software engineering',fontsize=22,fontname='tiro')
        for i,kind_ in steps:
            order.append(i)
            if kind_=='stationary':
                dest.insert_pdf(doc,from_page=i,to_page=i,annots=False,links=False,widgets=False)
                maps.append([1,0,0]);continue
            w,h=624,440
            s=1 if kind_=='wider'else .73 if kind_=='small'else[.7,.85,1.15,1.25][i]
            x=22+i*7;y=64-8*i
            box=fitz.Rect(x,y,x+s*doc[i].rect.width,y+s*doc[i].rect.height)
            assert box.x1<=w and box.y1<=h
            maps.append([s,x,y])
            if kind_=='direct':
                matrix(dest,doc,i,s,x,y,w,h);continue
            p=dest.new_page(width=w,height=h)
            if kind_=='print':
                pix=doc[i].get_pixmap(matrix=fitz.Matrix(2,2),annots=False)
                p.insert_image(box,pixmap=pix,keep_proportion=False)
            else:
                p.show_pdf_page(box,doc,i,keep_proportion=True)
                if kind_=='edited':
                    u,v=(box.x0+box.x1)/2,(box.y0+box.y1)/2
                    if idx%2:
                        p.draw_line((u-24,v+8),(u+19,v-7),color=(.75,.03,.25),width=1.3)
                    else:
                        p.draw_rect((u-20,v-9,u+21,v+8),color=None,fill=(1,1,1))
                        p.insert_text((u-10,v+4),"42",fontsize=10)
        dst=encode(dest)
    for i,flag in enumerate(roles):
        assert order.count(i)==(2 if flag=='double'else 0 if flag=='drop'else 1)
    with fitz.open(stream=dst,filetype='pdf')as d:
        assert len(d)==len(maps)==len(order)==5 and not scan(d)
    return dst,roles,order,maps
def main():
    pens=parts((base/'uji.zip').read_bytes())
    sources=registration()
    assert sha(base/'editions.json')=='d9db759ef3ac9dc8937babf2f4537c4b9c730abe4d3c4cbfc485579f715de625'
    z=read(base/'editions.json')
    seal=dict(courses=sha(base/'chosen.json'),uji=sha(base/'source.json'),editions=sha(base/'editions.json'),
            files={f:sha(DIR/f)for f in ['lecture_sample.md','mount-plan.md','mount_stage.py','uji_letters.py',
            'course_files.py','lecture_sources.py','native_pairs.py']})
    pin(ROOT/'registered.json',seal)
    catalog={}
    for n in range(11):
        file='a%02d'%n
        item=z['files'][file]
        path=base/'library'/(file+'.pdf')
        assert file in sources and sha(path)==item['sha256']
        with fitz.open(path)as origin:
            picks=[(2*j+1)*len(origin)//8 for j in range(4)]
            assert picks==item['selected']
            clean,old,bits,points,excluded=prepare(origin,picks,sequence(pens['%02d'%(n+1)]))
        with fitz.open(stream=clean,filetype='pdf')as doc:
            assert len(doc)==4
            for kind in groups:
                target,roles,order,maps=compose(doc,kind,n)
                key='mw%02d'%n+kind
                folder=ROOT/'pairs'/key
                pin(folder/'old.pdf',old);pin(folder/'new.pdf',target)
                pin(folder/'lookup.json',order)
                meta=dict(key=key,split=kind,group='controls',personal=False,n=124,input_sha256=[h(old),h(target)],
                    map=sha(folder/'lookup.json'),sheets=roles,transforms=maps,strokes=bits,vertices=points,
                    lanes=['course']*4,rotations=[0]*4,excluded=excluded,deck=file,selected=picks)
                pin(folder/'lock.json',meta)
                catalog[key]=meta
        print(file,bits,points,excluded,flush=True)
        del clean,old,target
        gc.collect();fitz.TOOLS.store_shrink(95)
    assert len(catalog)==66 and sum(t['strokes']for t in catalog.values())==1854*6
    pin(ROOT/'catalogue.json',catalog)
    print('staged',len(catalog),sha(ROOT/'catalogue.json'))
if __name__=='__main__':main()
