"""Keep the old measurements reproducible and add an interrupted-reply check."""

import re

from build_offline import ROOT, digest
from folio_counters import core, replace_once
from folio_line import add_layer
from folio_margins import MEASURED as PRIOR
from folio_reports import web

BASE = "33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe"
MODULE = "c040b0e882c78493282f5ecfae173cf9e2d579fce8a611a35ff590af9d4f6f25"
MEASURED = "3aeb902820a41ab77751c83e9377a399ff43279bb23e5552d555da2d39ac807a"


def adapter():
    data = (ROOT / "_build/js/release/build/bridge/chapters/chapters.js").read_bytes()
    if digest(data) != MODULE:
        raise ValueError("Verify the current MoonBit chapter adapter")
    body, tail = data.decode().rstrip().rsplit("\nexport ", 1)
    names = {"buildChapters", "readChapter", "crossesReply", "pairByChapter", "overlappingClaims"}
    pairs = {}
    if "</script" in body.lower() or not tail.startswith("{ ") or not tail.endswith(" }"):
        raise ValueError("Unexpected module in chapter adapter")
    for part in tail[2:-2].split(", "):
        key, name = part.split(" as ")
        if not re.fullmatch("[a-zA-Z_$0-9]+", key) or name not in names or name in pairs:
            raise ValueError("Unexpected chapter export")
        pairs[name] = key
    if set(pairs) != names:
        raise ValueError("Missing chapter export")
    fields = ",".join(k + ":" + v for k, v in pairs.items())
    return "const chapterReader=(()=>{\n" + body + "\nreturn {" + fields + "};\n})();\n"


def add_guard(page):
    start = "const reportIndexes=new WeakMap();"
    labels = "    index=citation.reviewOutline(titles);"
    conflict = "return interveningPlates(a,x,k,b,y,l,old,fresh)||repeatedReport(a,x,k,b,y,l,old,fresh);"
    return replace_once(page, [
        (start, adapter() + web("folio-chapter-boundary.js") + "\n" + start),
        (labels, labels + "\n    if(index)chapterMaps.set(book,chapterReader.buildChapters(titles));"),
        (conflict, conflict[:-1] + "||interruptedMove(a,x,k,b,y,l);"),
    ])


def captions(page):
    tag = '  const part=citation.reviewSection(index,x.page,line);'
    reason = '    case "repeated_reply":return "这条意见在回复后又出现了";'
    detail = '    case "repeated_reply":return "同一位审稿人的标题出现了两次，中间隔着作者回复和参考文献。请看两个位置再选。";'
    ask = '      repeated_reply:"作者回复中有重复的审稿人标题",'
    item = '    repeated_reply:"作者回复之后又出现同一审稿人的标题",'
    return replace_once(page, [
        (tag,tag + '\n  if(chapterAt(book,x,line)?.part==="interrupted")return "possible";'),
        (reason, '    case "later_reply":return "这处原话在回复标题之后";\n'
                 '    case "earlier_reply":return "旧笔记在回复标题之后";\n' + reason),
        (detail, '    case "later_reply":return "新版更早出现过作者回复标题。请看原页，核对这条笔记属于意见还是回复中的引文。";\n'
                 '    case "earlier_reply":return "旧稿前面有作者回复标题。请核对当时批注的是回复还是原来的意见。";\n' + detail),
        (ask, '      later_reply:"候选在作者回复标题之后，归属待核对",\n'
              '      earlier_reply:"旧笔记在作者回复标题之后，归属待核对",\n' + ask),
        (item, '    later_reply:"新版上文有作者回复标题，请核对出处",\n'
               '    earlier_reply:"旧版上文有作者回复标题，请核对出处",\n' + item),
        ('  if(row.chosen!==-1||row.readerLocked||row.readerHold||row.invalidTargets||',
         '  if((row.chosen!==-1&&(row.action||row.choices[row.chosen]?.exact))||row.readerLocked||row.readerHold||row.invalidTargets||'),
        ('  if(!record.exact||record.evidence==="manual")return;\n  const current=partAt(project.b,target);',
         '  if(!record.exact||record.evidence==="manual")return unpickedSection(row);\n  const current=partAt(project.b,target);'),
    ])


def guarded(data):
    if digest(data) != BASE:
        raise ValueError("Recheck the earlier source list")
    previous = ROOT / "qa" / "PageFerry-Voices.html"
    if previous.is_symlink() or previous.parent.is_symlink():
        raise ValueError("Unexpected QA symlink")
    previous.write_bytes(data)
    result = add_layer(data, "PageFerry-Margins.html", PRIOR, MEASURED, add_guard, "PageFerry-Sections.html")
    final = captions(result.decode("utf8")).encode("utf8")
    if core(final) != core(result):
        raise ValueError("The section captions affected the measured matcher")
    return final
