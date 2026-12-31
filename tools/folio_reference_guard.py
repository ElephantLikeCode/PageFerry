"""Build the local, deferral-only review bibliography check without changing prior readers."""
from pathlib import Path
import hashlib,re,sys
root=Path(__file__).resolve().parents[1]
def digest(b):
    return hashlib.sha256(b).hexdigest()
def once(text,needle,repl):
    if text.count(needle)!=1:
        raise ValueError("Unexpected reader template")
    return text.replace(needle,repl)
def compiler():
    raw=(root/'_build/js/release/build/bridge/chapters/chapters.js').read_bytes()
    if digest(raw)!='accde7abfd8ea84cd721b116eb50158a93ea48f9cdb20128d5728221902f0a41':
        raise ValueError("Check the chapter adapter before embedding")
    body,tail=raw.decode().rstrip().rsplit('\nexport ',1)
    if '</script'in body.lower()or not tail.startswith('{ ')or not tail.endswith(' }'):
        raise ValueError("Unexpected module")
    fields={}
    for part in tail[2:-2].split(', '):
        key,name=part.split(' as ')
        if not re.fullmatch(r'[a-zA-Z0-9_$]+',key)or name in fields:
            raise ValueError("Invalid binding")
        fields[name]=key
    if set(fields)!={'buildChapters','readChapter','crossesReply','pairByChapter','overlappingClaims','listChange'}:
        raise ValueError("Incorrect set of bindings")
    return 'const chapterReader=(()=>{\n'+body+'\nreturn {'+','.join(k+':'+v for k,v in fields.items())+'};\n})();\n'
def make(data):
    if digest(data)!='c0b6364a1f00dd938472d4d4e4a0ffa683c72e44300af0eb72a49675b4678003':
        raise ValueError("Rebuild the original abstract trial first")
    return guard_assembled(data)


def guard_assembled(data):
    view=data.decode()
    i=view.index('const chapterReader=')
    tail='\n})();\n'
    j=view.index(tail,view.index('return {buildChapters:',i))+len(tail)
    if digest(view[i:j].encode())!='74e2837c69002da8bca847da9964445fad1d6587243ec5c33c0ababe99def8c6':
        raise ValueError("Unexpected earlier chapter module")
    view=view[:i]+compiler()+view[j:]
    gate='  const direction=chapterReader.crossesReply(first,x.page,k,last,y.page,l);\n  if(!direction)return;'
    upgrade=gate[:gate.index('return;')]+'''{
    const data=chapterReader.listChange(first,x.page,k,last,y.page,l);
    if(!data)return;
    const [enter,before,after]=JSON.parse(data);
    return {change:enter?"later_reply":"earlier_reply",before,after};
  }'''
    view=once(view,gate,upgrade)
    view=once(view,'摘要核对试用版　·　可以识别移到短评下方的摘要。','出处核对试用版　·　审稿意见和作者回复里的引文可分开核对。')
    return view.encode()
if __name__=='__main__':
    if len(sys.argv)>1:raise SystemExit("Run without arguments in a separate build tree")
    out=root/'dist/PageFerry-Source-Preview.html'
    content=make((root/'dist/PageFerry-Abstract-Preview.html').read_bytes())
    if not out.exists():out.open('xb').write(content)
    if out.read_bytes()!=content:raise ValueError("Use an empty preview destination")
    print(out.name,len(content),digest(content))
