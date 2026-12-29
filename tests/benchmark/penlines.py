"""Build the small UCI trajectory figure from the licensed example only."""
from pathlib import Path
import json,hashlib,fitz
base=Path('local/round05/digits')
old=Path('dist/Handwriting/01-旧版手写.pdf')
assert hashlib.sha256(old.read_bytes()).hexdigest()==json.loads((base/'pairs/mzPF03/lock.json').read_bytes())['input_sha256'][0]
drawing=[]
with fitz.open(old)as doc:
    page=doc[0]
    for ann in page.annots():
        if ann.type[1]!='Ink':continue
        paths=ann.vertices
        pts=[p for stroke in paths for p in stroke]
        x,y=map(min,zip(*pts))
        r,b=map(max,zip(*pts))
        k=43/max(r-x,b-y)
        def scale(u,v):return [round(22+(u-(r+x)/2)*k,2),round(23+(v-(b+y)/2)*k,2)]
        drawing.append([[scale(*p)for p in stroke]for stroke in paths])
assert len(drawing)==10
path=Path('docs/v05/hand-lines.json')
path.write_text(json.dumps(drawing,separators=(',',':'))+'\n',encoding='ascii',newline='\n')
print(path,len(drawing),path.stat().st_size)
