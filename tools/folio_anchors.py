"""Independent checks for a visibly retained dash. Leave earlier readers pinned."""
import gzip
import re
import base64
import json
import subprocess
from build_offline import ROOT, digest
from folio_counters import replace_once, core
from folio_reports import web

BASE = "864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb"
MODULE = "97125f7cd2ea4e7f0b95016be0a8aca0bd66802401565679e9ea423ae2a0ae6b"


def pinned_module(data):
    """Accept a fresh compiler's two local parameter IDs only if the complete
    result becomes byte-identical to the audited module. Other differences fail.
    New MoonBit methods in citation can shift the compiler's symbol counter.
    """
    if digest(data) == MODULE:
        return data
    header = re.compile(rb"^function \w+OccurrencePB2Eq5equal\((_x_\d+), (_x_\d+)\) \{",re.M)
    found = list(header.finditer(data))
    if len(found) != 1 or found[0][1] == found[0][2]:
        raise ValueError("Unknown occurrence equality function")
    start = found[0].start()
    stop = data.index(b"\n}",found[0].end())
    names = dict(zip(found[0].groups(), (b"_x_3041", b"_x_3042")))
    block = re.sub(rb"\b_x_\d+\b",lambda m:names.get(m[0],m[0]),data[start:stop])
    result = data[:start] + block + data[stop:]
    if digest(result) != MODULE:
        raise ValueError("Verify the current MoonBit word context adapter")
    return result


def adapter():
    data = (ROOT / "_build/js/release/build/bridge/anchors/anchors.js").read_bytes()
    data = pinned_module(data)
    body, tail = data.decode().rstrip().rsplit("\nexport ", 1)
    names = {"anchorBook", "checkAnchors"}
    pairs = {}
    if "</script" in body.lower() or not tail.startswith("{ ") or not tail.endswith(" }"):
        raise ValueError("Unexpected module in word context adapter")
    for part in tail[2:-2].split(", "):
        key, name = part.split(" as ")
        if not re.fullmatch("[a-zA-Z_$0-9]+", key) or name not in names or name in pairs:
            raise ValueError("Unexpected word context export")
        pairs[name] = key
    if set(pairs) != names:
        raise ValueError("Missing word context export")
    fields = ",".join(k + ":" + v for k, v in pairs.items())
    return "const windowAnchors=(()=>{\n" + body + "\nreturn {" + fields + "};\n})();\n"


def guarded(data):
    if digest(data) != BASE:
        raise ValueError("Check the chapter reader before word comparisons")
    before = 'function cutDeskRows(book){'
    helpers = adapter() + web("folio-anchors.js") + "\n"
    hook = '    project={...loaded,isDemo};'
    compare = """    if(!loaded.readOnly)await checkPrintRuns(loaded,ctl.signal);
    ctl.signal.throwIfAborted();
"""
    result = replace_once(data.decode("utf8"), [
        ("</style></head>", web("folio-anchors.css") + "\n</style></head>"),
        ('可勾选项核对了选区及前后各 72 个字符，词内原有的连字符保留。请读过笔记再选。',
         '可勾选的条目已比对选区及前后各 72 个字符。请读过笔记再选。'),
        ('有多个位置、与别的批注冲突或无法可靠显示的条目请单独核对。',
         '同一复合词出现多次时，可能会列出前后原文各自唯一的首个候选。请看标题、页码和笔记再决定。'
         '无法判断时请用“看原页”单独核对。'),
        (before, helpers + before),
        (hook, compare + hook),
        ('  const items=[];\n  for(const r of book.rows){\n    if(!cutPending(r))continue;',
         '  const items=[],conflicts=protectedMarks(book);\n  for(const r of book.rows){\n    if(!cutPending(r))continue;'),
        ('    const why=heading?"附近标题不同":\n      r.choices.length!==1?"有多个候选位置":',
         '    const anchor=stableFlanks(r);\n'
         '    const verified=anchor?.group&&memo.literal&&memo.label==="same"&&conflicts&&!conflicts.has(r);\n'
         '    const why=heading?"附近标题不同":\n'
         '      anchor?.conflict?"前方标题不同，请单独核对":\n'
         '      anchor&&(!conflicts||conflicts.has(r))?"请单独核对标记范围":\n'
         '      verified?"":r.choices.length!==1?multipleHint(memo.label):'),
        ('    items.push({r,key,first:r.choices[0],memo,why,heading:',
         '    items.push({r,key,first:r.choices[0],memo,why,anchor,heading:'),
        ('    selected+(r.body?', '    selected+wordSource(item.anchor)+(r.body?'),
        ('  const blocked=new Set(book.b.existing.map(m=>m.page));\n  const list=[];',
         '  const blocked=new Set(book.b.existing.map(m=>m.page));\n  const list=[],intersections=protectedMarks(book);'),
        ('    if(r.type!=="Highlight"||r.choices.length!==1||!cutPending(r)||r.byRule||',
         '    const anchor=stableFlanks(r);\n'
         '    if(anchor&&(anchor.conflict||!intersections||intersections.has(r)))continue;\n'
         '    const confirmed=!!anchor;\n'
         '    if(r.type!=="Highlight"||r.choices.length!==1&&!confirmed||!cutPending(r)||r.byRule||'),
        ('    list.push({r,key,first:r.choices[0],u,v,clues});',
         '    list.push({r,key,first:r.choices[0],u,v,clues,anchor:confirmed?anchor:null});'),
        ('    (entry.clues?"附近的标题不同":sheetReasons.get(r.reason))+',
         '    (entry.anchor?esc(wordNote(entry.anchor)):entry.clues?"附近的标题不同":sheetReasons.get(r.reason))+'),
        ('function sheetExcerpt({r,u,v,clues}){', 'function sheetExcerpt({r,u,v,clues,anchor}){'),
        ('    (headings?\'<p class="proofHeading">',
         '    wordTitle(anchor,i)+(headings?\'<p class="proofHeading">'),
        ('    control("选入",()=>choose(true),"primary","proofChoose"));',
         '    control(entry.anchor&&entry.anchor.count>1?"选入第 "+(chosen(r).page+1)+" 页":"选入",'
         '()=>choose(true),"primary","proofChoose"));'),
        ('  label.textContent="仅含候选位置唯一的高亮，每组最多 8 条。";',
         '  label.textContent=items.some(t=>t.anchor&&t.r.choices.length>1)?'
         '"含多处同词的首个候选。逐条选入，每组最多 8 条。":"仅含候选位置唯一的高亮，每组最多 8 条。";'),
    ]).encode("utf8")

    if core(data) != core(result):
        raise ValueError("Reading prompts must not alter the matcher")
    return cover(result)

def cover(data):
    """Show the fictional jar on the trial cover. The old #break still works."""
    launcher = ROOT / "tools/folio-jar.mjs"
    sample = subprocess.run(
        ["node", str(launcher)], cwd=ROOT, check=True, capture_output=True,
    )
    sheets = json.loads(sample.stdout)
    if len(sheets) != 2 or not all(
        base64.b64decode(x, validate=True).startswith(b"%PDF-") for x in sheets
    ):
        raise ValueError("Unexpected jar example")
    block = web("folio-jar.js").replace(
        "JAR_SAMPLE_FILES", json.dumps(sheets, separators=(",", ":")),
    )
    hook = 'listen("paperDemo",async()=>{'
    result = replace_once(data.decode("utf8"), [
        ('<title>页渡 PageFerry · 引文校勘版</title>',
         '<title>页渡 PageFerry · 同词核对试用版</title>'),
        ('<p id="coverCopy">核对引文的上下文，把确认的批注保存到副本。</p>',
         '<p id="coverCopy">同词核对试用版　·　把确认的批注保存到副本。</p>'),
        ('潮位观测　·　虚构论文校样', '蓝罐　·　虚构藏品登记'),
        ('<span lang="en">Annotation 03</span>', '<span lang="en">Annotation 02</span>'),
        ('旧版<small>第 2 页</small>', '旧版<small>第 3 页</small>'),
        ('At the inlet, the <u>median error</u> was <del>3.2</del> mm.',
         'The museum must display the <u>Bristol-<br>glazed</u> bottle …'),
        ('At the inlet, the <u>median error</u> was <ins>5.2</ins> mm.',
         'The museum must <ins>not</ins> display the <u class="jarTerm">Bristol-glazed</u> bottle …'),
        ('划线没变，测量结果变了。', '多了一个 not，还能展出吗？'),
        ('试读这篇论文', '试读《蓝罐》'),
        (hook, block + "\n" + hook + "\n  if(!breakPreview)return jarExample(true);"),
        ('    ["chapterExample","港湾来信",',
         '    ["jarExample","蓝罐","三个相同的词，为什么只有一条笔记可以勾选？"],\n'
         '    ["chapterExample","港湾来信",'),
        ('      else if(id==="chapterExample")void chapterExample(true);',
         '      else if(id==="jarExample")void jarExample(true);\n'
         '      else if(id==="chapterExample")void chapterExample(true);'),
    ]).encode()
    if core(data) != core(result):
        raise ValueError("Example must not affect the measured matcher")
    return result


def reader_base():
    """Read the audited 0.11 input without a browser cache or a previous dist build."""
    source = ROOT / "tools/reader/folio-0.11.0.html.gz"
    if source.is_symlink():
        raise ValueError("Expected a regular reader input")
    with gzip.open(source, "rb") as file:
        data = file.read(6_900_231)
    if len(data) != 6_900_230 or digest(data) != BASE:
        raise ValueError("Check the pinned 0.11 reader input")
    return data


if __name__ == "__main__":
    dest = ROOT / "dist/PageFerry-Compound-Preview.html"
    if dest.parent.is_symlink():
        raise ValueError("Use a clean output directory")
    trial = guarded(reader_base())
    dest.parent.mkdir(exist_ok=True)
    if dest.exists() and (dest.is_symlink() or dest.read_bytes() != trial):
        raise FileExistsError("Choose a clean output folder to rebuild the trial")
    if not dest.exists():
        with dest.open("xb") as handle:
            handle.write(trial)
    print(dest.name, digest(trial))
