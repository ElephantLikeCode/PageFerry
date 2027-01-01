"""Build the two readers from the exact engine used for the paired study.

    python -B tools/edition/build.py

No document parser is executed in the build. The edition adds a guided interface,
original practice files, UTF-8 notices and more unit spellings for note checks. The optional
--base path is useful for iterating without rebuilding the frozen comparison.
"""
import argparse
import base64
import codecs
import gzip
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE_SHA = "6d2b13a23ccd2fb48288f0570f23fe2ad3e9fd1e0828635f921e6b0d4aa098e7"
SCRIPT = '<script type="module">'


def read(path):
    return (HERE / path).read_text(encoding="utf-8")


def once(s, needle, new):
    if not needle or s.count(needle) != 1:
        raise ValueError("Expected one match for " + needle[:64])
    return s.replace(needle, new)


def bounds(text, start, end):
    a = text.index(start)
    b = text.index(end, a + len(start))
    return text[a:b]


def notice(script):
    blob = re.search(r'"terms":"([^"]+)"', script)[1]
    source = gzip.decompress(base64.b64decode(blob)).decode("utf-8")
    content = once(source, "PageFerry • 0.9.9", "PageFerry 0.13.0 - Third-party notices")
    content = once(content, "Choose 使用说明 → 第三方许可 to retrieve them.",
                   'Open "Third-party notices" in the footer to read or save them.')
    # The legal text stays intact. Windows Notepad and other local readers
    # can recognize UTF-8 without guessing a system code page.
    valid = content.replace("\r\n", "\n").replace("\n", "\r\n")
    text = codecs.BOM_UTF8 + valid.encode("utf-8")
    packed = base64.b64encode(gzip.compress(text, mtime=0)).decode("ascii")
    return once(script,blob,packed), text


def landing(pre):
    form = bounds(pre, '<div id="fileShelf">', '<div id="folioExamples"')
    hooks = bounds(pre, '<div id="folioExamples"', '<noscript>')
    # Keep original event targets for the full sample index and old deep links.
    keep = re.findall(r'\bid="([a-zA-Z0-9]+)"',hooks)
    keep += ["batchDemo","leadNotes"]
    hooks = "\n".join('<button type="button" id="'+item+'"></button>' for item in keep)
    new = read("landing.html").replace("@PICKER@",form).replace("@HOOKS@",hooks)
    new = new.replace("@FERRY@", read("quay.svg"))
    pre = once(pre, bounds(pre, '<main id="home"', '<main id="processing"'), new)
    pre = once(pre, bounds(pre, '<span class="local"', '<button class="quiet" id="help"'),
               '<button type="button" id="browse" aria-haspopup="dialog">示例库</button>\n')
    pre = once(pre, '<button class="quiet" hidden id="restart"',
               '<a class="language" lang="en" hreflang="en" href="en/index.html">English</a>\n'
               '<button class="quiet" hidden id="restart"')
    pre = once(pre,"页渡 PageFerry · 论文对读","页渡 PageFerry · PDF 批注迁移与摘录")
    return pre


def compile_page(pre,script,after,lang,bridge):
    pre = landing(pre)
    if lang == "en":
        from english import labels, messages, examples, wording
        pre = labels(pre)
        script = wording(examples(messages(script)))
        # Assemble English headings directly from structured records. Never
        # translate already-rendered Markdown containing a reader's prose.
        sys.path.insert(0, str(HERE.parent))
        from build_quote import library
        subprocess.run(["moon","build","bridge/excerpts","--target","js","--release"],
                       check=True,cwd=ROOT)
        module=library("excerpts",["readingListEn"])
        if "</script" in module.lower():
            raise ValueError("Unexpected script tag in reading list bridge")
        script = once(script, "showInventory(source,info,()=>get(data,true));",
                      "showInventory(source,info,()=>readingListEn(data));")
        script += "\n" + module
    pre = once(pre, "</head>", "<style>\n"+read("reader.css")+read("lesson.css")+read("decisions.css")+read("preview.css")+"</style>\n</head>")
    script, text = notice(script)
    # The paper matcher remains byte-for-byte the measured one. Add explicit
    # unit spellings to the separate note checks, without converting values
    # or letting a suggestion change the exported note automatically.
    script = once(script,"|ms|min|mins|sec|hrs|hours?|",
                  "|ms|minutes?|seconds?|(?:milli|micro|nano)seconds?|"
                  "(?:(?:milli|centi|kilo)?met(?:er|re)|(?:milli|kilo)gram|millilit(?:er|re))s?|"
                  "min|mins|sec|hrs|hours?|")
    script = once(script,"|毫安|秒|米|克|升|吨|天|","|毫安|秒钟|秒|米|克|升|吨|天|")
    # New help and a task-based sample library replace the long version timeline.
    script = once(script, bounds(script, 'listen("changes",', 'listen("moreInfo",'), "")
    help_body = bounds(script,"function help(){",'\n}\n')
    script = once(script,help_body, 'function help(){ return showQuickHelp();')
    script = once(script,'if(!isDemo&&hasProof(project)){','if(!lessonStarting&&!isDemo&&hasProof(project)){')
    script = once(script, 'function homeControls(){','function homeControls(){\n  refreshPrimer();')
    script = once(script, 'const inUse=()=>readingOnly||project||abort||files.A||files.B||$("demo").disabled;',
                  'const inUse=()=>project||abort||files.A||files.B||$("demo").disabled;')
    script = once(script, '$("otherSamples").append(link);',
                  'link.dataset.exercise=id;\n    $("otherSamples").append(link);')
    script = once(script, '$("otherSamples").firstElementChild.focus();', 'indexSamples();')
    script = once(script, 'const originalTitle=$("coverTitle")',
                  'var lessonStarting=false;\nconst originalTitle=$("coverTitle")')
    # Give a value just outside the selected phrase space in the thumbnail.
    # This changes only the cropped raster. Leave mark geometry untouched.
    script = once(script, "inline.replaceChildren(cut(sheet,bounds,true));",
                  """const zone=liveCitation(row)?.zone;
        const trim=bounds.slice();
        if(zone==="L")trim[0]=Math.max(0,trim[0]-.14*sheet.width);
        if(zone==="R")trim[2]=Math.min(sheet.width,trim[2]+.14*sheet.width);
        inline.replaceChildren(cut(sheet,trim,true));""")
    script = script.replace("\ufffd","\\uFFFD")
    demo = bounds(script, "async function citationDemo(", "\n}\n")
    data = bounds(demo, "const [old,now]=", "\n    await begin(").split("=",1)[1]
    script = once(script, demo, "function practiceFiles(){return "+data+"}\n" +
                  once(demo,data,"practiceFiles();"))
    script = once(script,"choices.append(links);section.append(choices);",
                  "choices.append(links);section.append(choices);\n    labelChoices(choices,links,r,fact,carry);")
    script = once(script,bounds(script,"counter.textContent=(picked?", "\n    const msg="),
                  "decisionCount(counter,picked,pending.length,rows.length);")
    script = once(script,'const excerpt=citationExcerpt(f.y.line,f.fresh,36);',
                  'const excerpt=citationExcerpt(f.y.line,f.fresh,64);')
    script = once(script,'function saveBlob(data,type,name) {',r'''function saveBlob(data,type,name) {
  if(typeof data==="string"&&/^text\/(plain|markdown)\b/i.test(type)&&!data.startsWith("\uFEFF"))data="\uFEFF"+data;''')
    script = once(script,'keys.join("")','keys.join(langPair(""," "))')
    if lang == "en":
        script = script.replace('+"p. "+','+" p. "+')
        script = script.replace('lang="zh-CN"><head>', 'lang="en"><head>')
    # The set of eligible rows still comes from visibleBatch. The dialog
    # previews those exact rows and lets readers exclude individual matches.
    block = bounds(script,'  listen("batch",()=>{','  listen("undo",()=>{')
    script = once(script, block, '  listen("batch",previewBatch);\n')
    block = bounds(script,'  put("batch",icon("adv")+',';\n')
    script = once(script, block, '  put("batch",icon("adv")+batchLabel(count,!!listQuery))')
    block = bounds(script,'    q("proofBatch").textContent=',';\n')
    script = once(script, block, '    q("proofBatch").textContent=batchLabel(batch.length,!!listQuery)')
    if lang == "en":
        from counters import counts
        script = counts(script)
    script += "\n\n" + read("lesson.js")+read("companion.js")+read("decisions.js")+read("preview.js")
    from placement import augment
    script=augment(script,lang,bridge)
    return (pre+script+after).encode("utf-8"), text


def build(base, out, langs):
    raw = base.read_bytes()
    if hashlib.sha256(raw).hexdigest() != BASE_SHA:
        raise ValueError("The measured reader changed. Check the build and refresh the regression tests.")
    pre, module = raw.decode().split(SCRIPT,1)
    script, after = module.rsplit('</script>',1)
    from placement import make_bridge
    bridge=make_bridge()
    for lang in langs:
        data, notices = compile_page(pre+SCRIPT,script,'</script>'+after,lang,bridge)
        dst = (out / "en" if lang == "en" else out) / "index.html"
        dst.parent.mkdir(parents=True,exist_ok=True)
        dst.write_bytes(data)
        print(lang, hashlib.sha256(data).hexdigest(), len(data))
    (out/"PageFerry-LICENSES.txt").write_bytes(notices)
    from reports import build_reports
    build_reports(out)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", type=Path)
    parser.add_argument("--out", type=Path, default=ROOT/"dist"/"edition")
    parser.add_argument("--lang", choices=("en","zh"))
    args=parser.parse_args()
    if not args.base:
        args.base=ROOT/"dist"/"PageFerry-Review.html"
        if not args.base.exists():
            subprocess.run([sys.executable,"-B","tools/build_citation_review.py"],cwd=ROOT,check=True)
    build(args.base,args.out,[args.lang] if args.lang else ["zh","en"])
