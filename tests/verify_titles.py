"""Check the native annotation boxes, text and notes in the actual exported files."""
from pathlib import Path
import re,sys,ctypes
import fitz,pypdfium2 as pdfium
api=pdfium.raw
def expected(s):
 if s.startswith(('一早离港','<em>旧稿')):return 1,'the last survey vessel left the western harbour'
 if s.startswith('保留这句'):return 2,'the eastern lock was closed during the survey'
 if s.startswith('这里只说明'):return 3,'winter survey and do not establish the date'
 raise AssertionError(s[:5])
def compact(s):return ''.join(s.split())
def rect(v):return tuple(f(t) for f in (min,max)for t in (v[::2],v[1::2]))
def seen(cells,box):
 x,y,r,b=box
 return compact(''.join(c for l,t,c in cells if x<=l<r and y<=t<b))
def mu(f):
 with fitz.open(f)as d:
  txt=[p.get_text()for p in d];page=d[0]
  cells=[((a['bbox'][0]+a['bbox'][2])/2,(a['bbox'][1]+a['bbox'][3])/2,a['c'])
     for s in page.get_text('rawdict',flags=0)['blocks']for l in s.get('lines',[])for i in l['spans']for a in i['chars']]
  out={}
  for a in page.annots():
   assert a.type[1]=='Highlight'and len(a.vertices)==4
   note=a.info['content']
   index,words=expected(note)
   assert index not in out
   exact=seen(cells,rect([v for p in a.vertices for v in p]))
   assert compact(words)==exact,(f.name,words,exact)
   out[index]=(note,exact)
  assert all(not list(d[i].annot_xrefs()) for i in range(1,len(d)))
  return txt,out
def second(f):
 bundle={}
 with pdfium.PdfDocument(f)as d:
  assert len(d)==6
  for i in range(len(d)):
   p=d[i]
   try:
    n=api.FPDFPage_GetAnnotCount(p)
    if i:
     assert not n
     continue
    t=p.get_textpage()
    points=[]
    for k in range(t.count_chars()):
     char=chr(api.FPDFText_GetUnicode(t,k));x,y,r,b=t.get_charbox(k,loose=True)
     if not char.isspace():points.append(((x+r)*.5,(y+b)*.5,char))
    t.close()
    for j in range(n):
     a=api.FPDFPage_GetAnnot(p,j)
     assert a
     try:
      kind=api.FPDFAnnot_GetSubtype(a)
      if kind==api.FPDF_ANNOT_POPUP:continue
      assert kind==api.FPDF_ANNOT_HIGHLIGHT and api.FPDFAnnot_CountAttachmentPoints(a)==1
      q=api.FS_QUADPOINTSF()
      assert api.FPDFAnnot_GetAttachmentPoints(a,0,ctypes.byref(q))
      pos=rect([q.x1,q.y1,q.x2,q.y2,q.x3,q.y3,q.x4,q.y4])
      size=api.FPDFAnnot_GetStringValue(a,b'Contents',None,0)
      assert 2<=size<=4096 and size%2==0
      raw=(ctypes.c_ushort*(size//2))()
      assert api.FPDFAnnot_GetStringValue(a,b'Contents',raw,size)==size
      note=bytes(raw).decode('utf-16-le')
      assert note.endswith(chr(0));note=note[:-1]
      idx,words=expected(note)
      assert idx not in bundle and seen(points,pos)==compact(words)
      bundle[idx]=(note,seen(points,pos))
     finally:api.FPDFPage_CloseAnnot(a)
   finally:p.close()
 return bundle
def verify(f):
 prefix=Path(str(f).rsplit('-',1)[0])
 width,_,variant=prefix.name.split('-')
 a=Path(str(prefix)+'-in0.pdf');b=Path(str(prefix)+'-in1.pdf')
 with fitz.open(a)as source:
  p=source[0]
  notes={n.info['content']for n in p.annots()}
 body,m=mu(f)
 with fitz.open(b)as fresh:assert [p.get_text()for p in fresh]==body
 for i,(note,chars)in m.items():assert note in notes
 assert m==second(f)
 desired={1} if f.name.endswith('-single.pdf')or variant=='duplicate'else {1,2,3}if variant in ['clean','markup']else {1,3}
 assert set(m)==desired,(f.name,set(m),desired)
 return len(m)
if __name__=='__main__':
 assert __debug__
 root=Path(sys.argv[1])if len(sys.argv)>1 else Path(__file__).resolve().parent.parent/'qa/paper'
 files=sorted([*root.glob('*-single.pdf'),*root.glob('*-confirmed.pdf')])
 assert files
 count=sum(verify(f) for f in files)
 print(len(files),'PDF copies and',count,'annotations reproduced with original text, notes and exact glyphs in MuPDF and PDFium')
 if '--full'in sys.argv:
  for width in (1360,768,375,320):
   for variant in ('number','clean'):
    for name in ('single','confirmed'):assert root/f'{width}-ed-{variant}-{name}.pdf'in files
  assert len(files)==22 and count==40
