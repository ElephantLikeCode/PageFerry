"""Second, independent readback of the six-scenario browser exercise.
The built-in UI uses PDF.js and pdf-lib. Use MuPDF here and never reuse
its scoring table. Accept equivalent visible characters for highlights."""
from collections import Counter
from pathlib import Path
import math, re, fitz
home=Path('qa/try-guard')
types=('Highlight','Underline','Squiggly','StrikeOut')
def points(m):
    if m.type[1]in('Ink',):
        return list(m.vertices)
    if m.type[1]in('Line','Polygon','PolyLine',*types):
        return [m.vertices]
    r=m.rect
    return [[r.tl,r.br]]
def tri(p,quads):
    rects=[fitz.Quad(quads[i:i+4]).rect for i in range(0,len(quads),4)]
    return [(i,j,k,l,c['c'])for i,b in enumerate(p.get_text('rawdict')['blocks'])
            for j,line in enumerate(b.get('lines',[]))for k,s in enumerate(line['spans'])for l,c in enumerate(s['chars'])
            if not c['c'].isspace()and any((fitz.Rect(c['bbox']).tl+fitz.Rect(c['bbox']).br)*.5 in r for r in rects)]
def parse(file):
    table={};dim=[]
    with fitz.open(file)as d:
        for p in d:
            dim.append(tuple(p.rect))
            for m in p.annots():
                if m.type[1]=='Popup':continue
                key=m.info['content']
                assert key not in table and re.fullmatch(r'PF-Q-[0-9]{6}',key)
                path=points(m)
                table[key]=(m.type[1],p.number,path,tri(p,path[0])if m.type[1]in types else None)
    return table,dim
def match(a,b,expected):
    old,size=parse(a)
    new,now=parse(b)
    assert size==now and len(old)==expected and set(new)==set(old)
    report=Counter()
    for key,(t,i,path,text)in old.items():
        shape,j,line,next_text=new[key]
        assert (t,i)==(shape,j)
        x,y,w,h=size[i]
        assert x==y==0
        geometry=len(path)==len(line)and all(len(v)==len(u) and all(
            abs(5*p[0]/6+w/12-q[0])<=.1 and abs(5*p[1]/6+h/12-q[1])<=.1 for p,q in zip(v,u)) for v,u in zip(path,line))
        same=t in types and bool(text)and text==next_text
        assert geometry or same,(key,t,len(text or[]),len(next_text or[]))
        report[t]+=1
        report['glyph'if not geometry else'geometry']+=1
    print(a.name,dict(report))
if __name__=='__main__':
    match(home/'shrink-old.pdf',home/'shrink-output.pdf',6)
    match(home/'pen-old.pdf',home/'pen-write.pdf',12)
