"""Offline two-sided continuity experiment on the verified PageFerry reader."""
from pathlib import Path
import re,sys,subprocess
from folio_study import ROOT,assemble,once,write,text
def library():
    js=ROOT/"_build/js/release/build/bridge/continuity/continuity.js"
    body,exports=js.read_text(encoding="utf8").strip().rsplit("\nexport ",1)
    found=re.findall(r"([a-zA-Z0-9_$]+) as ([a-zA-Z$]+)",exports)
    if sorted(k for _,k in found)!=["checkContinuity","contestedLocation"]or re.search(r"^(?:import|export)\s",body,re.MULTILINE):
        raise ValueError("Expected isolated continuity helpers")
    bindings=",".join(f"{key}:{value}"for value,key in found)
    return "const {checkContinuity,contestedLocation}=(()=>{\n"+body+"\nreturn {"+bindings+"};\n})();\n"
def build():
    data=assemble()
    source=data.decode("utf-8")
    guard=library()+text("continuity.js")
    if re.search(r"</script",guard,re.I):raise ValueError("Unexpected closing tag")
    insertion="    if(!loaded.readOnly)await allowLiteralPhrases(project,ctl.signal);"
    prior='function carryReady(){\n  const arr=readyRows();'
    after='function carryReady(){\n  const arr=readyRows().concat(project.rows.filter(r=>liveContact(project,r)));'
    review='function readingHint(r,reason,signals) {'
    title='function readingTitle(r,reason){'
    edits=[
      (prior,guard+"\n"+after),
      (insertion,insertion+'\n    if(!loaded.readOnly&&!isDemo&&$("autoSafe").checked){holdContested(project);await checkContacts(project,ctl.signal);}'),
      (title,title+'\n  if(contactDisputes.has(r)&&!r.manual)return "原句在新版有多处";\n  if(r.byRule&&contactProofs.has(r))return "新版保留了这处高亮的原文";'),
      (review,review+'\n  if(contactDisputes.has(r)&&!r.manual)return "另一处的前后文字更完整。检查它属于原文、引用还是回复，再选择位置。";\n  if(r.byRule&&contactProofs.has(r))return "论文编号和版本顺序一致。高亮在两版中各出现一次，左右文字和选区位置也核对过。";'),
    ]
    page=source
    for old,new in edits:page=once(page,old,new)
    restored=page
    for old,new in reversed(edits):restored=once(restored,new,old)
    assert restored.encode("utf8")==data
    # Catch name collisions anywhere in the final, combined script.
    scopes = re.findall(r"<script(?:\s[^>]+)?>(.*?)</script>", page, re.S | re.I)
    main=[s for s in scopes if "function holdContested(book)" in s]
    if len(main)!=1:raise ValueError("Unexpected application script")
    subprocess.run(["node", "--check", "--input-type=module"], input=main[0].encode("utf8"), cwd=ROOT, check=True)
    return page.encode("utf8")
if __name__=="__main__":
    if not __debug__:raise RuntimeError("Keep verification enabled")
    write(build(),sys.argv[1]if len(sys.argv)>1 else "PageFerry-Continuity")
