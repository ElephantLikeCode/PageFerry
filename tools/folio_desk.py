"""Only add a bounded display for uncertain phrases. Verify the underlying reader bytes."""
from pathlib import Path
from folio_reference_guard import once
import hashlib,sys,re
root=Path(__file__).resolve().parents[1]
def assemble():
    raw=(root/'dist/PageFerry-ReaderPlus.html').read_bytes()
    if hashlib.sha256(raw).hexdigest()!='4b34cfd3098539bcc69547c16a9663de8ed7e76ba1f39b8c892dad37a47f6344':
        raise ValueError('Build the measured literal-phrase reader first')
    src=(root/'web/folio-nearby.js').read_text('utf-8')
    if '</script' in src.lower():raise ValueError('Unexpected marker')
    hook='function phrasePreview(r,reading){'
    intro='h.textContent="页脚版次标记也有变化";'
    verified='if(t.changes.length){'
    changes=[(hook,src+'\n'+hook+'\n  if(reading)showHeldPhrase(r);'),
             (intro,'h.textContent=t.first?"页脚版次标记也有变化":"文献标记也有变化";'),
             (verified,'if(t.first&&t.last&&t.changes.length){')]
    result=raw.decode()
    for a,b in changes:result=once(result,a,b)
    origin=result
    for a,b in reversed(changes):origin=once(origin,b,a)
    if origin.encode()!=raw:raise ValueError("Unexpected changes")
    return result.encode()
if __name__=='__main__':
    name=sys.argv[1] if len(sys.argv)==2 else "PageFerry-Review"
    if not re.fullmatch('[A-Za-z0-9-]{1,45}',name):raise ValueError('Check name')
    path=root/'dist'/(name+'.html')
    if path.is_symlink() or path.parent.is_symlink():raise ValueError('Clean output required')
    data=assemble()
    if not path.exists():path.open('xb').write(data)
    if path.read_bytes()!=data:raise ValueError('Use a fresh filename')
    print(path.name,hashlib.sha256(data).hexdigest())
