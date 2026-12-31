"""Compile the reading desk on top of the pinned 0.12.4 HTML.
Reject any unrelated changes in the candidate selection and PDF writer.
"""
from pathlib import Path
import base64
import hashlib
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
BASE = "679a77b3befd959fcf789a238df0fb92757de0e5fa23a2c78b483de5b1c826c1"

def digest(b):
    return hashlib.sha256(b).hexdigest()

def asset(name):
    return (ROOT/"web"/name).read_text(encoding="utf8").strip("\n")

def library():
    file = ROOT/"_build/js/release/build/bridge/review/review.js"
    body, export = file.read_text(encoding="utf8").strip().rsplit("\nexport ", 1)
    match = re.fullmatch(r"\{ ([a-zA-Z0-9_$]+) as selectionDelta \}", export)
    if not match or re.search(r"^(?:import|export)\s", body, re.MULTILINE):
        raise ValueError("Expected one isolated function in the review adapter")
    return "const selectionDelta=(()=>{\n"+body+"\nreturn "+match[1]+";\n})();\n"

def example():
    js = ('import {gallery} from "./tools/folio-gallery.mjs";'
          'console.log(JSON.stringify(await Promise.all([false,true].map(async i=>'
          '(await gallery(i)).toString("base64")))));')
    sample = json.loads(subprocess.check_output(["node","--input-type=module","-e",js],cwd=ROOT))
    if len(sample)!=2 or not all(base64.b64decode(z,validate=True).startswith(b"%PDF-") for z in sample):
        raise ValueError("Invalid demonstration")
    return asset("folio-gallery.js").replace("FOLIO_MAPS", json.dumps(sample,separators=(",",":")))

def between(text, a, b):
    i = text.index(a)
    return text[i:text.index(b,i)]

def insert(text, a, b):
    if text.count(a) != 1:
        raise ValueError("Unexpected base edition near "+a[:48])
    return text.replace(a, b)

def assemble():
    raw = (ROOT/"dist/PageFerry-FieldGuide.html").read_bytes()
    if digest(raw) != BASE:
        raise ValueError("Rebuild the field guide first")
    source = raw.decode("utf8")
    functions = library()+asset("folio-checkpoint.js")+"\n"+example()
    decision = asset("folio-decision.js")
    css = asset("folio-checkpoint.css")
    if re.search("</script", functions+decision, re.I) or re.search("</style",css,re.I):
        raise ValueError("Unsafe embedded content")
    action = between(source, '  const controls=[control("看原页",inspect', '  const body=\'<div class="proofLead"><strong>')
    banner = between(source, '    (entry.anchor?esc(wordNote(entry.anchor)):', "    sheetExcerpt(entry)+")
    desc = between(source, '  label.textContent=items.some(t=>t.anchor', '  box.append(button,label);box.hidden=false;')
    hook = 'const sheetReasons=new Map(['
    sample = '    ["shoreExample","海岸记录",'
    help_title = '<h3>0.12.4　前后文与断词</h3>'
    items = [
      ("</style></head>", css+"\n</style></head>"),
      (hook, functions+"\n\n"+hook),
      ("list.push({r,key,first:r.choices[0],u,v,clues,anchor:",
       "list.push({r,key,first:r.choices[0],u,v,clues,delta:shapeOfProof(u,v),anchor:"),
      ("function sheetExcerpt({r,u,v,clues,anchor}){", "function sheetExcerpt({r,u,v,clues,anchor,delta}){"),
      ("  const middle=sheetText(u[1],v[1],0);",
       "  const middle=delta===0?[sheetText(u[1],u[1],0)[0],sheetText(v[1],v[1],0)[0]]:sheetText(u[1],v[1],0);"),
      (action, decision+"\n"),
      (banner, '    deltaLine(entry)+memo+\'</div>\'+\n'),
      ('(yes?"选入第 "+(y.page+1)+" 页":"稍后")+',
       '(yes?"选入第 "+(y.page+1)+" 页":"稍后")+(yes&&t.delta===2?"<em>已复核差异</em>":"")+'),
      ('modal("连续对读　"+(run.offset+', 'modal((run.lane===undefined?"连续对读":proofKinds[run.lane])+"　"+(run.offset+'),
      (desc+'  box.append(button,label);box.hidden=false;',
       '  offerProofGroups(book,items,box,button,label);'),
      (sample, '    ["mapExample","地图抽屉","三条批注。哪条只改了换行，哪条从 18 变成了 81？"],\n'+sample),
      ('      else if(id==="shoreExample")void shoreExample(true);',
       '      else if(id==="mapExample")void mapExample(true);\n      else if(id==="shoreExample")void shoreExample(true);'),
      (help_title, '<h3>0.12.5　按选区差异对读</h3><p>在「更多示例」打开《地图抽屉》。从「改动总览」选择连续对读，或先看一组。原字相同只说明划线文字一致，标题和前后文也可能有改动。遇到其他差异时可对照选区全文，再决定是否沿用笔记。选「稍后」会保留待办。</p>'+help_title),
    ]
    output = source
    for a, b in items:
        output = insert(output,a,b)
    recovered = output
    for a, b in reversed(items):
        recovered = insert(recovered,b,a)
    if recovered.encode("utf8") != raw:
        raise ValueError("Other reader code changed")
    return output.encode("utf8")

if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv)==2 else "PageFerry-Check"
    if not re.fullmatch(r"[A-Za-z0-9-]{1,48}",name):
        raise ValueError("Use a simple name")
    dest = ROOT/"dist"/(name+".html")
    if dest.is_symlink() or dest.parent.is_symlink():
        raise ValueError("Use a clean build directory")
    data = assemble()
    if not dest.exists():
        dest.open("xb").write(data)
    if dest.read_bytes()!=data:
        raise FileExistsError("Build in a fresh folder or choose another name")
    print(dest.name,digest(data))
