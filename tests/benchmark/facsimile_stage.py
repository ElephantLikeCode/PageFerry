"""Initial registration and deterministic assembly. No private file inputs."""
from pathlib import Path
import json,os,sys,hashlib,fitz,gc,re
from collections import Counter
import pen_data
D=Path(os.environ.get('PF_LAB','local/round05')).resolve()
P=Path(__file__).parent
pen_data.BASE=D/'digits'
from pen_fixture import samples,place,same,scan
from pen_data import digest,put
from run import read,sha
ROOT=D/'facsimile'
groups=['stationary','unpacked','reduced','editor','reprint','mixed']
def pin(p,b):
    assert ROOT in p.resolve().parents and not p.is_symlink()
    if p.exists():assert sha(p)==digest(b)
    else:p.write_bytes(b)
def layout(k,num):
    if k=='unpacked':return [(num+j)%4 for j in (2,1,3,0)]
    if k=='reduced':return [(num+j)%4 for j in (1,3,0,2)]
    if k=='mixed':return [(num+j)%4 for j in (3,2,0,2)]
    return list(range(4))
def encode(doc):return doc.tobytes(garbage=3,no_new_id=True,deflate=True)
def paint(inp,n,digits):
    ref={};parts=points=0
    with fitz.open(inp)as doc:
        assert len(doc)==4
        for i,p in enumerate(doc):
            assert not p.rotation and len(p.get_images())==1
            for m in list(p.annots()):p.delete_annot(m)
        clean=encode(doc)
        for i,p in enumerate(doc):
            w,h=p.rect.width,p.rect.height
            for j in range(14):
                x=(.075+.85*(j%2))*w;y=(.11+.13*(j//2))*h
                seq=digits[j+1][4*n+i]
                pts=place(seq,x,y,w*.073,h*.059)
                a=p.add_ink_annot(pts)
                k='case-%04d'%(len(ref)+1)
                a.set_info(title='Ink Desk',content=k)
                a.set_colors(stroke=[(.05,.28,.65),(.64,.08,.33),(.08,.53,.42)][j%3])
                a.set_border(width=[1.4,1.9][j%2]);a.set_opacity(.92 if j%3==0 else 1);a.update()
                ref[k]=(i,[[v for xy in z for v in xy]for z in pts])
                parts+=len(pts);points+=sum(map(len,pts))
        packed=encode(doc)
    with fitz.open(stream=packed,filetype='pdf')as reloaded:
        notes=scan(reloaded)
        assert len(notes)==len(ref)==56
        for mark in notes:
            page,coords=ref[mark['msg']]
            assert mark['page']==page and mark['kind']=='Ink'and same(coords,mark['pts'],.002)
    return packed,clean,parts,points
def stage():
    assert D==P.resolve()or D.name=='round05'
    ROOT.mkdir(exist_ok=True)
    first=read(D/'bindery/ready.json')
    tracker={'plan':sha(P/'facsimile-plan.md'),'parts':sha(D/'bindery/ready.json'),'origin':sha(D/'digits/origin.json'),
        'code':{k:sha(P/k)for k in ('facsimile_stage.py','pen_fixture.py','pen_data.py','pen_decode.py','native_pairs.py')}}
    put(ROOT/'registered.json',tracker)
    digits=samples();catalog={}
    for n in range(12):
        book='bi%02d'%n
        path=D/'bindery/pairs'/(book+'-editor')/'old.pdf'
        assert sha(path)==first['inputs'][book+'-editor']['inputs'][0]
        old,clean,parts,points=paint(path,n,digits)
        for k in groups:
            tag='fn%02d'%n+k
            root=ROOT/'pairs'/tag
            root.mkdir(parents=True,exist_ok=True)
            if k=='stationary':target=clean
            else:
                pk=book+'-'+k
                ref=first['inputs'][pk]
                assert ref['inputs'][0]==sha(path)
                target=(D/'bindery/pairs'/pk/'new.pdf').read_bytes()
                assert digest(target)==ref['inputs'][1]
            seq=layout(k,n);roles=['keep']*4
            if k=='mixed':
                roles[(n+1)%4]='drop'
                roles[(n+2)%4]='double'
                if first['sheets'][book][(n+3)%4]['change']:roles[(n+3)%4]='changed'
            for i,role in enumerate(roles):
                assert seq.count(i)==(2 if role=='double'else 0 if role=='drop'else 1)
            with fitz.open(stream=target,filetype='pdf')as dst:
                assert len(dst)==4 and all(not list(p.annots())for p in dst)
            pin(root/'old.pdf',old);pin(root/'new.pdf',target)
            put(root/'lookup.json',seq)
            meta=dict(n=56,key=tag,group='controls',split=k,personal=False,input_sha256=[digest(old),digest(target)],
                map=sha(root/'lookup.json'),sheets=roles,counts={k:14*v for k,v in Counter(roles).items()},
                lanes=['scan']*4,rotations=[0]*4,strokes=parts,vertices=points)
            put(root/'lock.json',meta)
            catalog[tag]=meta
        print(book,parts,points,roles,flush=True)
        del old,clean,target;fitz.TOOLS.store_shrink(95);gc.collect()
    assert len(catalog)==72
    put(ROOT/'catalogue.json',catalog)
    print('full sample',len(catalog),sum(v['n']for v in catalog.values())//len(groups),sha(ROOT/'catalogue.json'))
if __name__=='__main__':stage()
