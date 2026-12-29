"""Make the reflow experiment from the exact two 0.9.9 artifacts.
Pinned source and application inputs only. No network or evaluation data.
Run with optional three arguments <original> <qa> <new output directory>.
"""
from pathlib import Path
import hashlib,sys,json
DIR=Path(__file__).parent
pins={'original':'d466e72a21c905b05acc5398567feed203fce0a3182b4efd498856e65b3c89b0','qa':'2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'}
def h(b):return hashlib.sha256(b).hexdigest()
def step(source,old,new):
    if source.count(old)!=1:raise ValueError('Expected one occurrence '+old[:48]+' got '+str(source.count(old)))
    return source.replace(old,new)
def create(raw,script):
    s=raw.decode('utf8')
    if '</script'in script.lower():raise ValueError('Invalid source')
    slot='async function matchBooks(a,b,progress,signal) {'
    s=step(s,slot,script+'\n'+slot)
    old='''    row.index=i;
    row.chosen=0;
    row.action="";'''
    s=step(s,old,'''    if(row.status==="review"||row.status==="changed"){
      const bridge=await reflowBridge(a,row,b);
      if(bridge){
        row.status="same";row.reason=bridge;row.risks=[];
        row.choices[0].exact=true;row.choices[0].evidence=bridge;
      }
    }
'''+old)
    s=step(s,'    if(row.status==="same"&&!fact.uncertain){\n      const g=await b.grid(target.page);', '''    if(row.status==="same"&&fact.exact&&!fact.uncertain&&SUPPORTED.includes(row.type)){
      const boundary=roleBoundary(a,row.from,b,target);
      if(boundary){
        row.changedHeading=boundary;
        row.status=fact.status="review";row.reason=fact.reason="paragraph_role";
        row.risks=fact.risks=["scope"];
      }
    }
    if(row.status==="same"&&!fact.uncertain){
      const g=await b.grid(target.page);''')
    q='fact.equivalent=row.reason==="soft_break"'
    s=step(s,q,'fact.equivalent=row.reason==="paragraph_break"||row.reason==="soft_break"')
    s=step(s,'  printed_break:"断词','''  paragraph_break:"同一个词在两行间拆开了。文中另有完整拼法，两侧文字和实际行距都能核对。",
  paragraph_role:"同一段前的短标题或适用对象变了。原话还在，请核对这条笔记是否仍适用。",
  paragraph_line:"原句和前后两处独有的文字都在，上一行也对得上。已经核对行距与排版。",
  printed_break:"断词''')
    s=step(s,'<title>页渡 PageFerry · PDF 批注迁移</title>','<title>页渡 · 段落实验版</title>')
    s=step(s,'<b>页渡</b><span>PageFerry</span>','<b>页渡</b><span>段落实验版</span>')
    return s.encode('utf8')
def seal(out,b):
    if not out.exists():
        with out.open('xb')as f:f.write(b)
    if out.read_bytes()!=b:raise ValueError('Changed '+out.name)
if __name__=='__main__':
    if len(sys.argv)!=4:raise SystemExit('usage: bind40_make.py original.html qa.html new-directory')
    origin,qa,dest=map(Path,sys.argv[1:])
    js=(DIR/'bind40_bridge.js').read_text('utf8')
    manifest=dict(builder=h(Path(__file__).read_bytes()),addon=h(js.encode('utf8')),base=pins,staged={})
    for f,key,rel in [(qa,'qa','qa/test.html'),(origin,'original','dist/PageFerry.html')]:
        b=f.read_bytes()
        if h(b)!=pins[key]:raise ValueError('Requires frozen 0.9.9')
        x=create(b,js)
        out=dest/rel
        if not out.resolve().is_relative_to(dest.resolve())or dest.is_symlink():raise ValueError('target')
        out.parent.mkdir(exist_ok=True,parents=True)
        seal(out,x)
        manifest['staged'][key]=h(x)
    buf=(json.dumps(manifest,sort_keys=True,separators=(',',':'))+'\n').encode()
    seal(dest/'experiment.json',buf)
    print('trial',h(buf),manifest['staged'])
