"""The one deliberate confirmation must produce exactly one native highlight on page 5."""
from pathlib import Path
import sys,fitz
from verify_captions import mu,readback
from verify_titles import compact
folder=Path(sys.argv[1])
examples=Path(sys.argv[2])
assert __debug__
old=examples/'1360-normal-old.pdf'
new=examples/'1360-normal-new.pdf'
with fitz.open(old)as doc:
 notes=[a.info['content']for p in doc for a in p.annots()if a.info['content'].startswith('回看这组观测')]
 assert len(notes)==1
for width in (1360,375,320,768,1024,640):
 f=folder/(str(width)+'-one.pdf')
 assert mu(f,new)==readback(f)=={4:(notes[0],compact('The team compared the morning observations with the log kept by the duty officer'))}
print('Six screen sizes, six native PDFs, one matching highlight each verified with two independent readers.')

import json
for section,terms,sides in [('bank',('southern','northern'),(2,5)),('abstract',('makes it clear','does not establish'),(0,0))]:
 marks=json.loads((folder/(section+'-ink.json')).read_bytes())
 for paper,i,phrase,pixels in zip((old,new),sides,terms,marks,strict=True):
  with fitz.open(paper)as doc:
   page=doc[i]
   box,=page.search_for(phrase)
   a,t,b,h=box
   good=[(x,y,z) for x,y,z in pixels if abs(x*page.rect.width-a)<2.1 and abs(y*page.rect.width-b)<2.1 and abs(z*page.rect.height-h)<3.25]
   assert len(good)>=2,(paper,i,phrase,pixels[:3],list(box))
   print('Verified the drawn underline on',i+1,phrase)
