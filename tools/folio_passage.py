"""Add reversible, independently anchored passage matching to the locked C2 build."""
import json,re,sys,subprocess
from folio_study import ROOT,once,write,text,digest
def library():
    code=(ROOT/'_build/js/release/build/bridge/passage/passage.js').read_text(encoding='utf8')
    body,names=code.strip().rsplit('\nexport ',1)
    m=re.fullmatch(r"\{ (\w+) as matchPassage \}",names)
    if not m or re.search(r'^(?:export|import)\s',body,re.M):
        raise ValueError("Unexpected passage bridge")
    return 'const matchPassage=(()=>{\n'+body+'\nreturn '+m[1]+';\n})();\n'
def compose():
    current=(ROOT/'dist/Trial-C2.html').read_bytes()
    assert digest(current)=='d4e4100914052f5b0d359b3f2176bd9322b68838847ba2502fd1d3617ff68706'
    s=current.decode()
    source=library()+text('passage.js')
    if re.search(r'</script',source,re.I):raise ValueError('Malformed helper')
    action='holdContested(project);await checkContacts(project,ctl.signal);'
    title='function readingTitle(r,reason){'
    why='function readingHint(r,reason,signals) {'
    edits=[
      ('function contactPending(book,row){',source+'\nfunction contactPending(book,row,passage=false){'),
      ('book.isDemo||riskyContact(row)||','book.isDemo||(passage?passageRisk(row):riskyContact(row))||'),
      ('row.choices.length!==1||!c.exact||c.evidence!=="quote"||c.readingChoice||','(!passage&&row.choices.length!==1)||!c.exact||c.evidence!=="quote"||c.readingChoice||'),
      ('x.end-x.start<10||x.end-x.start>320||Math.abs(x.page-y.page)>12||','x.end-x.start<(passage?3:10)||x.end-x.start>320||Math.abs(x.page-y.page)>12||'),
      ('concat(project.rows.filter(r=>liveContact(project,r)))','concat(project.rows.filter(r=>liveContact(project,r)||livePassage(project,r)))'),
      (action,action+'await checkPassages(project,ctl.signal);'),
      (title,title+'\n  if(r.byRule&&passageProofs.has(r))return "这处高亮前后的文字都对得上";'),
      (why,why+'\n  if(r.byRule&&passageProofs.has(r))return "高亮两侧各有一段原文，在两版中都只出现一次。已核对两段之间的高亮范围。";')
    ]
    for a,b in edits:s=once(s,a,b)
    back=s
    for a,b in edits[::-1]:back=once(back,b,a)
    assert back.encode()==current
    scope=[c for c in re.findall(r'<script(?:\s[^>]+)?>(.*?)</script>',s,re.S|re.I)if 'function livePassage(' in c]
    assert len(scope)==1
    subprocess.run(['node','--check','--input-type=module'],input=scope[0].encode(),check=True)
    return s.encode()
if __name__=='__main__':write(compose(),sys.argv[1])
