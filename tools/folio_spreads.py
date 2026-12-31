"""Build an optional two-page reading desk from the measured application.
Keep PageFerry's placement engine and native PDF exporter byte-identical.
"""
from pathlib import Path
import hashlib,sys,re
from folio_reference_guard import once
root=Path(__file__).resolve().parents[1]
base='d3c487b741ff5a7f63f5409b2e015e82c60f2603ea3613e965a3a056b097beb7'
def sha(d):return hashlib.sha256(d).hexdigest()
def assemble():
    raw=(root/'dist/PageFerry-Reader.html').read_bytes()
    if sha(raw)!=base:raise ValueError('Rebuild the verified reader first')
    page=raw.decode('utf-8')
    text=(root/'web/reading-comparison.js').read_text('utf-8')
    desk=(root/'web/folio-proof-sheets.js').read_text('utf-8')
    css=(root/'web/folio-proof-sheets.css').read_text('utf-8')
    if '</script' in desk.lower() or '</style' in css.lower() or not text.endswith('\n}\n'):
        raise ValueError('Unexpected template')
    # Only add view functions and collect the alternate wording already shown
    # in this modal. The measured application can be recovered byte for byte.
    js=(root/'_build/js/release/build/bridge/spreads/spreads.js').read_text('utf-8')
    body,decl=js.strip().rsplit('\nexport ',1)
    exports={}
    if not decl.startswith('{ ') or not decl.endswith(' }') or '</script' in body.lower():
        raise ValueError('Unexpected edit bridge')
    for value in decl[2:-2].split(', '):
        part,alias=value.split(' as ')
        if alias in exports or not re.fullmatch(r'[A-Za-z0-9_$]+',part):raise ValueError('Binding')
        exports[alias]=part
    if set(exports)!={'locateEdit','pageVariant'}:raise ValueError('Exports')
    desk='const [paperEdit,pageVariant]=(()=>{\n'+body+'\nreturn ['+exports['locateEdit']+','+exports['pageVariant']+'];\n})();\n'+desk
    enhanced=once(text,'  const pair=(caption,left,right)=>{',
      '  const nearby=[];\n  const pair=(caption,left,right,side=0)=>{\n    if(side)nearby.push({left,right,side});')
    enhanced=once(enhanced,'pair("图注前文有改动",d.original,d.revised);','pair("图注前文有改动",d.original,d.revised,-1);')
    enhanced=once(enhanced,'pair("图注后文需要核对",d.original,d.revised);','pair("图注后文需要核对",d.original,d.revised,1);')
    enhanced=once(enhanced,'pair(headline,d.original,d.revised);','pair(headline,d.original,d.revised,key==="earlier"?-1:key==="later"?1:0);')
    enhanced=once(enhanced,':"摘要中的改动";',':item.local?"高亮旁的改动":"摘要中的改动";')
    with_desk=desk+'\n'+enhanced[:-2]+'  sheetComparison(r,plate,item,nearby);\n}\n'
    page=once(page,text,with_desk)
    style=(root/'web/reading-comparison.css').read_text('utf-8')
    page=once(page,style,style+'\n'+css)
    intro='图注与摘要试用版　·　断词和改写分别核对。'
    next_intro='点开改动的词，看原页上的位置。'
    label='label.textContent=value.text;heading.append(label);'
    addition=label+'paperLink(heading,row,value);'
    page=once(page,label,addition)
    page=once(page,intro,next_intro)
    title='<title>页渡 PageFerry · 图注与摘要试用版</title>'
    revised='<title>页渡 PageFerry · 双页对读</title>'
    page=once(page,title,revised)
    undo=once(once(once(once(page,revised,title),next_intro,intro),style+'\n'+css,style),with_desk,text)
    undo=once(undo,addition,label)
    if undo.encode()!=raw:raise ValueError('Unexpected differences outside reading view')
    return page.encode()
def build():
    name=sys.argv[1] if len(sys.argv)==2 else 'PageFerry-Spreads'
    if not re.fullmatch('[A-Za-z0-9-]{1,50}',name):raise ValueError('Choose a fresh output name')
    p=root/'dist'/(name+'.html')
    value=assemble()
    if p.is_symlink() or p.parent.is_symlink():raise ValueError('Clean directory needed')
    if not p.exists():p.open('xb').write(value)
    if p.read_bytes()!=value:raise FileExistsError('Choose a new output name')
    print(p.name,len(value),sha(value))
if __name__=='__main__':build()
