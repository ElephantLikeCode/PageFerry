"""Independent post hoc audit of the one originally unresolved counter.
Do not change the initial label or infer whether a note is still suitable."""
import pypdfium2 as pdfium
import fitz,hashlib,json,os,sys,collections,statistics
from pathlib import Path
home=Path(__file__).resolve().parent
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(home/'folio-check/verified.json')=='63a1ca40a2326c124f80210960208eae58f9a75eb13e31d0a70b67e3a5a1cef9'
proof=read(home/'folio-check/verified.json')
info=read(home/'folio-check/roster.json')
raw=[]
for entry,c in proof['table'].items():
    assert c['status']
    for r in c['rows']:
        if r[-1]==r[-2]:continue
        assert entry=='zh11'and not r[1]and r[-2][1]=='defer'and r[-1][2]==1
        raw.append(r)
assert len(raw)==6
source=home/'guides-cn/pairs/zh11'
out=home/'folio-check/outputs/pfcounter/zh11'
assert [sha(source/(i+'.pdf'))for i in ['old','new']]==info['entries']['zh11']['inputs']
assert sha(out/'raw.pdf')==read(out/'run.json')['out']['raw.pdf']
def rects(file,n,tag):
    with fitz.open(file)as d:
        p=d[n];marks=[a for a in p.annots()if a.info['content']==tag]
        assert len(marks)==1
        a=marks[0];v=a.vertices
        assert a.type[1]=='Highlight'
        return [[tuple(z)for z in v[k:k+4]]for k in range(0,len(v),4)]
def readpage(file,n,marks):
    doc=pdfium.PdfDocument(file);p=doc[n];t=p.get_textpage()
    raw=[];local=[]
    h=p.get_height()
    windows=[fitz.Quad(q).rect for q in marks]
    for i in range(t.count_chars()):
        c=t.get_text_range(i,1)
        if not c.strip():continue
        x,b,r,y=t.get_charbox(i)
        point=((x+r)/2,h-(b+y)/2)
        if h-point[1]>55:raw.append((c,round(point[0],1),round(point[1],1)))
        if any(point in w for w in windows):local.append((c,round(point[0],1),round(point[1],1)))
    t.close();p.close();doc.close();return raw,local
l=source/'old.pdf';r=out/'raw.pdf'
values=[]
for idx,mo,want,kind,lit,prior,(target,score,body) in sorted(raw):
    v=int(target[1:].split('-')[0])-1;u=v-1
    z=rects(l,u,idx);t=rects(r,v,idx)
    A,a=readpage(l,u,z);B,b=readpage(r,v,t)
    C,c=readpage(source/'new.pdf',v,t)
    ax=list(zip(*a))[0]if a else()
    answer=dict(id=idx,kind=kind,prior=score,source=u+1,target=v+1,area=bool(z==t),oldLen=len(a),newLen=len(b),
      sameBody=A==B==C,sameLetters=bool(a and a==b==c),sameText=bool(ax and ax==tuple(i[0]for i in b)))
    print(answer,flush=True)
    values.append(answer)
data=dict(audit=sha(Path(__file__)),session=sha(home/'folio-check/verified.json'),extra=values)
dest=home/'folio-check/counter-extra.json'
if not dest.exists():
    with dest.open('x',encoding='utf8')as io:json.dump(data,io,sort_keys=True)
assert read(dest)==data
