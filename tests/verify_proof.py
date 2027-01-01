from pathlib import Path
import sys,hashlib,json,re,base64
import fitz,pypdfium2 as pd
sys.path.insert(0, str(Path(__file__).resolve().parent / "benchmark"))
from folio_pdfium import Glyphs,annotation_rectangles
# In this exercise the annotation bodies are Chinese notes, not benchmark IDs.
import folio_pdfium,ctypes
from pypdfium2 import raw as api
def body(annot):
 n=api.FPDFAnnot_GetStringValue(annot,b"Contents",None,0)
 assert 2<=n<=512 and n%2==0
 u=(ctypes.c_ushort*(n//2))()
 assert api.FPDFAnnot_GetStringValue(annot,b"Contents",u,n)==n
 val=bytes(u).decode("utf-16le")
 assert val[-1]=="\x00"
 return val[:-1]
folio_pdfium.content_id=body
q=Path(__file__).resolve().parents[1]
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def examine(label,raw=False):
 assert re.fullmatch(r'[A-Za-z0-9-]{1,52}',label)
 d=q/'qa'/label
 stats=json.loads((d/'verified.json').read_bytes())
 page=q/'dist'/(stats['html']+'.html')
 assert sha(page)==stats['reader']
 src=page.read_text(encoding='utf-8')
 encoded=re.search(r'const \[first,last\]=(\["JVBER[^;]+\])\.map\(',src).group(1)
 orig,fresh=[base64.b64decode(k)for k in json.loads(encoded)]
 keys=['引用前核对数值和单位。','这句话能支持原来的结论吗？']
 def check(p,target,table,at):
  data={}
  with fitz.open(stream=p,filetype='pdf') as doc,fitz.open(stream=target,filetype='pdf')as ref:
   assert [p.get_text()for p in doc]==[p.get_text()for p in ref]
   for leaf in doc:
    for a in leaf.annots():
     assert leaf.number==at and a.type[1]=='Highlight'and a.info['title']=='澜'
     name=a.info['content']
     assert name in keys and name not in data
     boxes=[]
     for idx in range(0,len(a.vertices),4):
      v=a.vertices[idx:idx+4]
      boxes.append(fitz.Rect(min(x[0]for x in v),min(x[1]for x in v),max(x[0]for x in v),max(x[1]for x in v)))
     chars=(x for b in leaf.get_text('rawdict',flags=fitz.TEXTFLAGS_RAWDICT&~fitz.TEXT_PRESERVE_IMAGES)['blocks']for l in b['lines'] for s in l['spans']for x in s['chars'])
     letters=''.join(x['c']for x in chars if any((fitz.Rect(x['bbox']).tl+fitz.Rect(x['bbox']).br)/2 in box for box in boxes))
     data[name]=letters.strip()
     if raw:print(name,repr(data[name]))
  assert data==table,(data,table)
  with pd.PdfDocument(p)as doc:
   pdf=doc[at]
   try:
    g=Glyphs(pdf)
    lookup={name:g.covered(boxes)[1] for name,boxes in annotation_rectangles(pdf)}
    flatten=lambda t:re.sub(r'\s+','',t.lower())
    assert {k:flatten(v)for k,v in lookup.items()}=={k:flatten(v)for k,v in data.items()},(lookup,data)
   finally:pdf.close()
  return data
 first='median error';last='significant after adjustment'
 check(orig,orig,dict(zip(keys,[first,last])),1)
 for report in stats['report']:
  s=report['select'];path=d/(s+'.pdf')
  assert sha(path)==report['sha']
  expected={}
  if s not in ('second','onlyPhrase'):expected[keys[0]]=first
  if s!='first':expected[keys[1]]=('not 'if s not in ('plain','onlyPhrase')else '')+last
  assert len(expected)==report['n']
  view=check(path.read_bytes(),fresh,expected,2)
  print(s,list(view.values()))
if __name__=='__main__':examine(sys.argv[1],len(sys.argv)>2)
