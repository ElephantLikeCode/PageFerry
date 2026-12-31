"""Two independent annotation APIs, unchanged page text and note content.
The two-line observation is printed as a single line after reflow.
"""
from pathlib import Path
import sys,ctypes
import fitz,pypdfium2 as pdfium
from verify_titles import compact,rect,seen,expected
api=pdfium.raw
def target(note):
 if note.startswith('回看这组观测'):return 4,4,'The team compared the morning observations with the log kept by the duty officer'
 idx,quote=expected(note)
 return idx,0,quote
def check(note,book,index,cells,box):
 number,p,words=target(note)
 assert p==index and number not in book
 hit=seen(cells,box)
 assert compact(words)==hit,(number,hit,words)
 book[number]=(note,hit)
def mu(f,baseline):
 result={}
 with fitz.open(f)as doc,fitz.open(baseline)as raw:
  assert len(doc)==len(raw)==6
  for i,p in enumerate(doc):
   assert p.get_text()==raw[i].get_text()
   assert not list(raw[i].annot_xrefs())
   cells=[((a['bbox'][0]+a['bbox'][2])/2,(a['bbox'][1]+a['bbox'][3])/2,a['c'])
          for s in p.get_text('rawdict',flags=0)['blocks']for l in s.get('lines',[])for col in l['spans']for a in col['chars']]
   for a in p.annots():
    assert a.type[1]=='Highlight'and len(a.vertices)==4
    check(a.info['content'],result,i,cells,rect([v for point in a.vertices for v in point]))
 return result
def readback(f):
 result={}
 with pdfium.PdfDocument(f)as d:
  assert len(d)==6
  for i in range(len(d)):
   p=d[i]
   try:
    n=api.FPDFPage_GetAnnotCount(p)
    if not n:continue
    table=p.get_textpage()
    points=[]
    for k in range(table.count_chars()):
     char=chr(api.FPDFText_GetUnicode(table,k));x,y,r,b=table.get_charbox(k,loose=True)
     if not char.isspace():points.append(((x+r)*.5,(y+b)*.5,char))
    table.close()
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
      assert note.endswith(chr(0))
      check(note[:-1],result,i,points,pos)
     finally:api.FPDFPage_CloseAnnot(a)
   finally:p.close()
 return result
def inspect(f):
 before,part=f.stem.rsplit('-',1);old=f.with_name(before+'-old.pdf');new=f.with_name(before+'-new.pdf')
 with fitz.open(old)as d:
  notes={v.info['content']for p in d for v in p.annots()}
  assert len(notes)==5
 expected_ids={4}if before.endswith('-normal')else set()
 if part=='confirmed':expected_ids|={1,3}
 actual=mu(f,new)
 assert set(actual)==expected_ids and all(a[0]in notes for a in actual.values())
 assert actual==readback(f)
 return len(actual)
if __name__=='__main__':
 assert __debug__
 root=Path(sys.argv[1])
 examples=sorted([*root.glob('*-auto.pdf'),*root.glob('*-confirmed.pdf')])
 assert len(examples)==19
 total=sum(map(inspect,examples))
 assert total==38
 print(len(examples),'copies,',total,'notes. Native highlight coordinates, selected glyphs, page contents and comments verified.')
