"""Build the printed-compound edition. Preserve the previous reader's
byte-for-byte precondition and the original, opt-in batch control."""
from pathlib import Path
import hashlib,sys,re
from folio_reference_guard import once
root=Path(__file__).resolve().parents[1]
sha=lambda b:hashlib.sha256(b).hexdigest()
def module():
    path=root/'_build/js/release/build/bridge/transcript/transcript.js'
    body,decl=path.read_text('utf-8').strip().rsplit('\nexport ',1)
    if not(decl.startswith('{ ')and decl.endswith(' }')):raise ValueError('Expected an ES module')
    fields={}
    for name in decl[2:-2].split(', '):
        key,alias=name.split(' as ')
        if alias in fields or not re.fullmatch(r'[a-zA-Z0-9_$]+',key):raise ValueError('Invalid binding')
        fields[alias]=key
    if set(fields)!={'literalBook','literalPage','literalPhrase','literalContext'}:raise ValueError('Unexpected exports')
    return 'const transcript=(()=>{\n'+body+'\nreturn {'+','.join(k+':'+v for k,v in fields.items())+'};\n})();\n'
def assemble():
    raw=(root/'dist/PageFerry-Margins.html').read_bytes()
    if sha(raw)!='f00a62208a02c52ff98672ab2d60f6d14f2d2af9db258c8422424a5e0c3607c8':
        raise ValueError('Build the pinned margin viewer first')
    before=raw.decode()
    desk=module()+(root/'web/folio-transcript.js').read_text('utf-8')
    if '</script' in desk.lower():raise ValueError('Unexpected script')
    hook='function folioEvidence(r){'
    cue='''\n  if(r&&phraseProofs.has(r)&&originalCandidate(r)){
    const ref=phraseProofs.get(r);
    if(ref.book===project&&r.choices[0]===ref.c&&r.from&&chosen(r)&&
         spanKey(r.from)===ref.x&&spanKey(chosen(r))===ref.y){
      return "连字符在两版都保留了。选区和附近文字相符。"+(phraseCompanion(r)?"↵ 表示旧稿换行，导出时不写入这个符号。":"");
    }
  }'''
    step='if(!loaded.readOnly)allowFrontCopy(project);'
    check='firstPageStillFits(r)&&plateCanBatch(r)'
    patches=[(hook,desk+'\n'+hook+cue),(step,step+'\n    if(!loaded.readOnly)await allowLiteralPhrases(project,ctl.signal);\n    ctl.signal.throwIfAborted();'),(check,check+'&&literalStillValid(r)')]
    skin=(root/'web/folio-paragraphs.css').read_text('utf-8')
    if '</style' in skin.lower():raise ValueError('Unexpected CSS')
    point='function annotatedDiff(r,reading=false){'
    sheet='annotateFolio(target);showFolioEvidence(target)'
    css='.folioChange h3{font:600 14px/1.5 var(--ui);margin:0 0 7px}'
    patches.extend([(point,point+'\n  const pair=phrasePreview(r,reading);if(pair)return pair;'),
      (sheet,sheet+';printNearby(target)'),(css,skin+'\n'+css)])
    result=before
    for a,b in patches:result=once(result,a,b)
    original=result
    for a,b in reversed(patches):original=once(original,b,a)
    if original.encode()!=raw:raise ValueError('Unexpected changes')
    return result.encode()
if __name__=='__main__':
    name=sys.argv[1]if len(sys.argv)==2 else 'PageFerry-ReaderPlus'
    if not re.fullmatch('[A-Za-z0-9-]{1,50}',name):raise ValueError('Check output name')
    path=root/'dist'/(name+'.html')
    if path.parent.is_symlink() or path.is_symlink():raise ValueError('Clean output directory required')
    data=assemble()
    if not path.exists():path.open('xb').write(data)
    if path.read_bytes()!=data:raise ValueError('Use a fresh file name')
    print(path.name,sha(data))
