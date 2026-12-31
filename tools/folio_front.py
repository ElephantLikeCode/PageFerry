"""Attach the cover check to a verified Folio/compound build, for local evaluation."""
from pathlib import Path
import hashlib,re,sys
root=Path(__file__).resolve().parents[1]
compound='18a84098f9180440676f27baeeeddb16ee1b3ed1794b36967d12ba292de8ed67'
def sha(data):return hashlib.sha256(data).hexdigest()
def make(data):
 assert sha(data)==compound
 js=(root/'_build/js/release/build/bridge/front/front.js').read_text(encoding='utf-8').strip()
 body,end=js.rsplit('\nexport ',1)
 if not end.startswith('{ ') or not end.endswith(' }') or '</script'in body.lower():
  raise ValueError("Invalid cover adapter")
 exports={}
 for item in end[2:-2].split(', '):
  key,name=item.split(' as ')
  if not re.fullmatch(r'[a-zA-Z0-9_$]+',key)or name in exports:raise ValueError("Binding mismatch")
  exports[name]=key
 if set(exports)!={'compareCovers','reviewTitle','readEdits','readDiff'}:raise ValueError("Incomplete comparison adapter")
 extra='const frontPageText=(()=>{\n'+body+'\nreturn {'+','.join(k+':'+v for k,v in exports.items())+'};})();\n'
 host=(root/'web/folio-front.js').read_text(encoding='utf-8')
 host+='\n'+(root/'web/title-review.js').read_text(encoding='utf-8')
 style=(root/'web/title-review.css').read_text(encoding='utf-8')
 assert '</script'not in host.lower() and '</style'not in style.lower()
 result=data.decode().replace('</style>',style+'\n</style>',1)
 start='    if(!loaded.readOnly)await checkPrintRuns(loaded,ctl.signal);'
 step='    project={...loaded,isDemo};'
 receipt='function folioEvidence(r){'
 explain='''
  if(r&&frontWarnings.has(r)&&originalCandidate(r))return frontWarnings.get(r);
  if(r?.reason==="abstract_position"&&originalCandidate(r)&&firstPageStillFits(r)){
    return "题名和页脚文献号相符。高亮仍在摘要中，前后各核对了至少 64 个非空白字符。请另查论文结论是否更新。";
  }'''
 ready='const readyRows=()=>project.rows.filter(r=>r.batch&&!r.action&&!r.manual&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact);'
 for key,repl in [
   ('function cutDeskRows(book){',extra+host+'\nfunction cutDeskRows(book){'),
   (start,start+'\n    if(!loaded.readOnly)await measureFront(loaded,ctl.signal);'),
   (step,step+'\n    if(!loaded.readOnly)allowFrontCopy(project);'),
   (ready,ready.replace('?.exact);','?.exact&&firstPageStillFits(r));')),
   (receipt,receipt+explain),
   ('<title>页渡 PageFerry · 同词核对试用版</title>','<title>页渡 PageFerry · 摘要核对试用版</title>'),
   ('<div id="namePrompt"','<div id="titlePrompt" hidden><button id="compareTitle" type="button" class="textLink"></button></div>\n    <div id="namePrompt"'),
   ('function refreshSide(){','function refreshSide(){\n  refreshCoverTitle();'),
   ('同词核对试用版　·　把确认的批注保存到副本。','摘要核对试用版　·　可以识别移到短评下方的摘要。'),
  ]:
  assert result.count(key)==1,key[:44]
  result=result.replace(key,repl)
 return result.encode()
if __name__=='__main__':
 assert __debug__
 src=Path(sys.argv[1])if len(sys.argv)>1 else root/'dist/PageFerry-Compound-Preview.html'
 result=make(src.read_bytes())
 file=root/'dist'/('PageFerry-Abstract-Preview.html'if len(sys.argv)<=2 else sys.argv[2])
 assert file.suffix=='.html' and file.parent==root/'dist'
 if not file.exists():
  with file.open('xb')as f:f.write(result)
 assert file.read_bytes()==result
 print(file.name,sha(result),len(result))
