"""Attach the bilingual placement checks after translation, before script packaging."""
from pathlib import Path
import re
import subprocess

SOURCE=Path(__file__).resolve().parent
ROOT=SOURCE.parents[1]


def make_bridge():
    subprocess.run(["moon","build","bridge/editionlinks","--target","js","--release"],
                   cwd=ROOT,check=True)
    path=ROOT/"_build/js/release/build/bridge/editionlinks/editionlinks.js"
    code,path_exports=path.read_text(encoding="utf-8").strip().rsplit("\nexport ",1)
    pairs=re.findall(r"([\w$]+) as ([A-Za-z]\w+)",path_exports)
    if (sorted(name for sym,name in pairs)!=["coincidentEdge","pairedTitleLines","singleBylineMark"]
        or re.search(r"^(?:import|export)\s",code,re.M)):
        raise ValueError("Edition links bridge export mismatch")
    names=",".join(k for _,k in pairs)
    values=",".join(k+":"+v for v,k in pairs)
    return "const {"+names+"}=(()=>{\n"+code+"\nreturn {"+values+"};\n})();\n"


def augment(script,lang,bridge):
    def patch(old,new):
        nonlocal script
        if script.count(old)!=1:
            raise ValueError("Placement build does not match the reader: "+old[:68])
        script=script.replace(old,new)
    def source(name):
        return (SOURCE/name).read_text(encoding="utf-8")
    glue="\n".join([bridge,source("memos.js"),source("edge.js"),source("sentence.js"),source("contents.js"),source("byline.js")])
    start="async function checkEnclosures(book,signal){"
    patch(start,glue+"\n"+start)
    call="await removeStrayClosers(a,b,rows,signal);"
    patch(call,call+"\n  await checkCoincidentEdges(a,b,rows,signal);")
    call="const certificate=enclosingText(a.pages[x.page],x,b.pages[y.page],y,old,fresh,u,v);"
    patch(call,call[:-1]+"||\n        sentenceEvidence(a.pages[x.page],x,b.pages[y.page],y,old,fresh,u,v,r);")
    for scope in ("book","project"):
        hit=f"liveEnclosure({scope},r)"
        patch(hit,hit+f"||headingTransfer.live({scope},r)||abstractTransfer.live({scope},r)")
    call="await checkPublications(project,ctl.signal);"
    patch(call,"await headingTransfer.check(project,ctl.signal);await abstractTransfer.check(project,ctl.signal);"+call)
    if lang=="zh":
        heading=("目录和正文标题一致","两版的节号、标题和选中文字一致，目录与小节正文也能相互印证。请核对笔记是否仍适用。")
        sentence=("选区两侧文字一致","论文版本顺序、选区及两侧的独有文字能相互印证。请核对笔记是否仍适用。")
        byline=("作者标记有变，摘要相同","作者行的脚注符号有变化。选中的文字在两版摘要中位置一致，署名信息请单独核对。")
    else:
        heading=("Section title confirmed","Both tables of contents point to matching headings. The section number, highlighted text and distinctive prose agree. Check the note in context.")
        sentence=("Matching text on both sides","The paper versions, selection and unique surrounding passages agree. Check that the note still applies.")
        byline=("Same abstract, changed byline marker","A footnote symbol changed in the byline. The highlight has the same position in the same abstract. Check authorship separately.")
    needle='  if(r.byRule&&enclosureChecks.has(r))return "'
    if script.count(needle)!=2:raise ValueError("Missing placement explanations")
    a,b,c=script.split(needle)
    def label(i):
        return ('  if(r.byRule&&headingTransfer.has(r))return "'+heading[i]+'";\n'
                '  if(r.byRule&&abstractTransfer.has(r))return "'+byline[i]+'";\n'
                '  if(r.byRule&&enclosureChecks.get(r)?.certificate>=4)return "'+sentence[i]+'";\n')
    return a+label(0)+needle+b+label(1)+needle+c

