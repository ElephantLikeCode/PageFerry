"""Extend the read-only marker in the two-column viewer. Do not change
matching, auto-approval, saved state, review decisions or native export.
"""
import hashlib,re,sys
from pathlib import Path
from folio_reference_guard import once
root=Path(__file__).resolve().parents[1]
def sha(b):return hashlib.sha256(b).hexdigest()
def module():
    path=root/'_build/js/release/build/bridge/margins/margins.js'
    body,decl=path.read_text('utf-8').strip().rsplit('\nexport ',1)
    match=re.fullmatch(r'\{ ([a-zA-Z0-9_$]+) as captionInk \}',decl)
    if not match or '</script' in body.lower():raise ValueError('Unexpected margins module')
    return 'const marginInk=(()=>{\n'+body+'\nreturn '+match[1]+';\n})();\n'
def assemble():
    raw=(root/'dist/PageFerry-InkStage.html').read_bytes()
    if sha(raw)!='645d4ecb97b240a74d3b497cd56cd565c481a4fb31f6c3f2601ee1aaab6256a3':
        raise ValueError('Rebuild the reading edition first')
    source=raw.decode()
    start='  async function pinpoint(view,piece,side){'
    end='  function drawTrace(v,trace){'
    old=start+source.split(start)[1].split(end)[0]
    line='    const pos=paperEdit(p.raw,p.offsets[at.start],p.offsets[at.end],\n      piece.lead,piece.marked,piece.tail,side);\n    if(pos.length!==2)return;'
    new=once(old,line,line.split('\n    if')[0].replace('const pos','let pos')+'''
    let word=piece.marked,short=false;
    if(pos.length!==2){
      const frame=printedFragment(view,piece,side);
      if(!frame)return;
      pos=frame.span;word=frame.word;short=frame.short;
    }''')
    new=once(once(new,'norm(piece.marked)','norm(word)'),'!==piece.marked.trim()', '!==word.trim()')
    new=once(new,'return {boxes,x:', 'return {short,boxes,x:')
    desk=(root/'web/folio-fragment.js').read_text('utf-8')
    if '</script' in desk.lower():raise ValueError('Unexpected marker')
    intro='function sheetComparison(r,plate,edit,nearby){'
    key='    if(jumpTo.length){\n      jumpBar.prepend('
    note='    if(jumpTo.some(t=>t.map.some(point=>point?.short)))muted.append(node("span","","长段改写只标出节选中的可见部分。"));\n'
    patches=[(intro,module()+intro),(old,desk+'\n'+new),(key,note+key)]
    result=source
    for a,b in patches:result=once(result,a,b)
    undo=result
    for a,b in reversed(patches):undo=once(undo,b,a)
    if undo.encode()!=raw:raise ValueError('Unexpected changes')
    return result.encode()
if __name__=='__main__':
    name=sys.argv[1]if len(sys.argv)==2 else 'PageFerry-Margins'
    if not re.fullmatch('[A-Za-z0-9-]{1,50}',name):raise ValueError('Check output name')
    path=root/'dist'/(name+'.html')
    if path.parent.is_symlink() or path.is_symlink():raise ValueError('Clean output directory required')
    data=assemble()
    if not path.exists():path.open('xb').write(data)
    if path.read_bytes()!=data:raise ValueError('Use a fresh file name')
    print(path.name,sha(data))
