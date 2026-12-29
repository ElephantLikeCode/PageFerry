"""Make the reader mark experiment from the exact two 0.9.9 artifacts.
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
def create(raw,script,letters='',prod=False):
    s=raw.decode('utf8')
    if '</script'in script.lower()or'</script'in letters.lower():raise ValueError('Invalid source')
    marker='async function inkReader(book,highlights=false){'
    s=step(s,marker,script+'\n'+marker)
    s=step(s,'  const typed=typedNoteReader','  const paperSquare=paperSquareReader(lib,get,name,number,list,pathData);\n  const typed=typedNoteReader')
    s=step(s,'    const ap=box?(raster||', '''    const square=row.type==="Square"&&flags===708&&d.has(Name.of("AAPL:AKExtras"));
    const ap=square?await paperSquare(d,rect,p):box?(raster||''')
    s=step(s,'  if(ap?.raster){','  if(ap?.paint)return paperSquareForm(ctx,ap,profiles,base);\n  if(ap?.raster){')
    s=step(s,'        row.pictureText=pens.filter','        row.penPictures=pens.filter(p=>p.ap?.paint).length;\n        row.pictureText=pens.filter')
    s=step(s,'if(!pen.drawing||pen.row.type==="FreeText"||![0,4].includes(pen.flags))inkFail();',
        'if(!pen.drawing||pen.row.type==="FreeText"||(![0,4].includes(pen.flags)&&!(pen.row.type==="Square"&&pen.flags===708&&pen.ap?.paint)))inkFail();')
    s=step(s,'          if(mount)data=(row.type===','''          if(data.ap?.paint)inkRequire(!a.pages[i].dynamic&&!b.outputUnavailable&&
            targets.every(target=>!b.pages[target].dynamic));
          if(mount)data=(row.type===''')
    s=step(s,'strokes:pen.drawing?null:pen.strokes,geometry:', 'paint:!!pen.ap?.paint,strokes:pen.drawing?null:pen.strokes,geometry:')
    s=step(s,'n&&n.subtype===item.kind&&(item.kind!==','n&&n.subtype===item.kind&&(!item.paint||n.hasAppearance&&n.annotationFlags===708)&&(item.kind!==')
    s=step(s,'+(row.pictureText?','''+(row.penPictures?
    " 其中有 "+row.penPictures+" 张带透明背景的手绘图。保留原图及锁定状态，不带编辑器的专用数据，无法逐笔编辑。":"")+(row.pictureText?''')
    s=step(s, '    shape(d,"Type FontName FontFamily FontStretch FontBBox FontFile2 FontFile3 "+fields);',
        '''    shape(d,"Type FontName FontFamily FontStretch FontBBox FontFile2 FontFile3 CIDSet "+fields);
    // Subsetting metadata is optional here. Verify a bounded CID bitset
    // on a compact embedded face only. It is not needed for rendering.
    if(get(d,"CIDSet")){
      const set=get(d,"CIDSet");
      inkRequire(k==="CIDFontType0"&&get(d,"FontFile3")&&set instanceof Stream);
      shape(set.dict,"Length Filter");
      const bits=await pathData(set,12288);
      inkRequire(bits.length>0&&bits.length<=8192&&bits.some(v=>v!==0));
      budget(bits.length);
    }''')
    if letters:
        import modifier
        s=modifier.add(s,letters)
    if prod:
        s=step(s,'<title>页渡 PageFerry · PDF 批注迁移</title>','<title>页渡 · 图文实验版</title>')
        s=step(s,'<b>页渡</b><span>PageFerry</span>', '<b>页渡</b><span>图文实验版</span>')
        s=step(s,'只生成副本，原件不变。</span>','实验版只保存副本，导出后请核对。</span>')
    return s.encode('utf8')
def seal(out,b):
    if not out.exists():
        out.parent.mkdir(parents=True,exist_ok=True)
        with out.open('xb')as f:f.write(b)
    assert out.read_bytes()==b
def make(dest):
    js=(DIR/'pen_image.js').read_text('utf8')
    extra=DIR/'pen_letters.js'
    letters=extra.read_text('utf8')if extra.exists()else''
    manifest=dict(base=pins,code={k:h((DIR/k).read_bytes())for k in ['pen_build.py','pen_image.js']+(['pen_letters.js','modifier.py']if letters else[])},staged={})
    for src,key,rel in [(DIR/'test99.html','qa','qa/test.html'),(DIR/'v099.html','original','dist/PageFerry.html')]:
        b=src.read_bytes()
        if h(b)!=pins[key]:raise ValueError('Requires sealed 0.9.9')
        x=create(b,js,letters,key=='original')
        out=dest/rel
        if not out.resolve().is_relative_to(dest.resolve())or dest.is_symlink():raise ValueError('target')
        seal(out,x)
        manifest['staged'][key]=h(x)
    buf=(json.dumps(manifest,sort_keys=True,separators=(',',':'))+'\n').encode()
    seal(dest/'experiment.json',buf)
    print('trial',dest.name,h(buf),manifest['staged'])
if __name__=='__main__':
    sub=sys.argv[1]
    assert sub.isalnum()and sub.startswith('edition')
    make(DIR/sub)
