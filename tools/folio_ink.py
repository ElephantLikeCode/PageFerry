"""A keyboard and pointer shortcut to the already measured paper view.
Only the comparison dialog is touched. The reader runs without file URLs
other than its own and never needs a server.
"""
from pathlib import Path
import hashlib,sys,re
from folio_reference_guard import once
root=Path(__file__).resolve().parents[1]
def sha(d):return hashlib.sha256(d).hexdigest()
def assemble():
    raw=(root/'dist/PageFerry-Spreads.html').read_bytes()
    if sha(raw)!='8dad062313dbac6deae9817237f60f0d180e82a2bfe5648f314d51ba482c0269':
        raise ValueError('Rebuild the tested spreads first')
    source=raw.decode('utf-8')
    keys=(root/'web/folio-ink-link.js').read_text(encoding='utf-8')
    if '</script' in keys.lower():raise ValueError('Unexpected script')
    hook='  async function draw(v){\n    const alive=()=>!disposed&&current()&&v.frame.isConnected;'
    plain='      await changes();\n      if(current()&&!disposed&&edit?.local'
    follow='      await changes();\n      if(current()&&!disposed)readyToLocate();\n      if(current()&&!disposed&&edit?.local'
    desk=keys+'\n  const readyToLocate=connectEditionWords();\n'+hook
    sheet='#viewChange{font-weight:600;margin-inline-start:12px;min-height:36px;font-size:15px}'
    styles=sheet+'''
.editionColumns mark[role=button]{cursor:pointer;text-decoration-style:dashed;text-underline-offset:3px}
.editionColumns mark[role=button]:hover,.editionColumns mark[role=button]:focus-visible{outline:2px solid #135b55;outline-offset:2px}
#traceStatus{display:block;font:14px/1.55 var(--ui);color:#853d2c;margin-bottom:10px}
'''
    result=once(once(once(source,hook,desk),plain,follow),sheet,styles)
    undo=once(once(once(result,styles,sheet),follow,plain),desk,hook)
    if undo.encode()!=raw:raise ValueError('Unexpected change outside the dialog')
    return result.encode()
if __name__=='__main__':
    name=sys.argv[1] if len(sys.argv)==2 else 'PageFerry-InkStage'
    if not re.fullmatch('[A-Za-z0-9-]{1,50}',name):raise ValueError('Choose a fresh output name')
    p=root/'dist'/(name+'.html')
    value=assemble()
    if p.is_symlink()or p.parent.is_symlink():raise ValueError('Clean directory needed')
    if not p.exists():p.open('xb').write(value)
    if p.read_bytes()!=value:raise FileExistsError('Choose a new name')
    print(p.name,len(value),sha(value))
