"""Check a complete word on both pages, then reproduce the registered reader."""
from base64 import b64encode
import gzip
import re

from build_offline import ROOT, DIST, digest
from folio_counters import core, replace_once
from folio_previous import words_module
from folio_reports import MEASURED as SOURCE, web

MACHINE = "e5a96c61d148157c8935e25acc0b57da2feeff94552d479acfbd5d5b6370e2f1"
MEASURED = "533e68b577abfc2966f96a735e7b4064b1fe09564119a5440688c7e66b647a89"
ALIGNMENT = "6a5b4ddc9a545d1d6c1cdef9bba2d5bbd4e269d6823dab141a8afcaff4d4826a"


FINAL_MODULE = "5efd7c9e93518eed98ef272111a36cb440560c444cc3456ba62a5672e690fb74"
FINAL_READER = "bb3b177ea1690c2e1afcdfa144961e272a50300f46ca2a6410c7ba0b08608ccb"
FINAL_ALIGNMENT = "f97f41698ee548588c6b2aec1daefe9f158126652a3453a58de855bebd88fe7e"


def engine(page, module, expected):
    if digest(module) != expected:
        raise ValueError("Unexpected MoonBit module")
    data = bytearray(gzip.compress(module, compresslevel=9, mtime=0))
    data[9] = 255
    if gzip.decompress(data) != module:
        raise ValueError("Unexpected compression result")
    previous, = re.findall(r'"folio":"[A-Za-z0-9+/=]+"', page)
    return previous, '"folio":"' + b64encode(data).decode("ascii") + '"'


def words(page):
    point = "// Whole heading lines are the only input to the review outline."
    instruction = "await supportedFigure(a,row,b,target,'break')"
    gate = "  guardReportedQuotes(a,b,rows);"
    return replace_once(page, [
        engine(page, words_module(ROOT, MACHINE), MACHINE),
        (point, web("folio-words.js") + point),
        (instruction, instruction + "||await pairedToken(a,row,b,target)"),
        (gate, "  await offerWord(a,b,rows,signal);\n" + gate),
    ])


def chapters(page):
    module = (ROOT / "_build/js/release/build/bridge/folio/folio.js").read_bytes()
    cache = "const reportIndexes=new WeakMap();"
    index = "    index=citation.reviewOutline(titles);"
    tail = "\n  return {\n    change,\n    before:JSON.parse(citation.reviewLabels"
    note = "// A chapter name can occur several pages before the matching subsection."
    check = " if(!matched||!await sameParent(a,u,em,b,v,en))return false;"
    return replace_once(page, [
        engine(page, module, FINAL_MODULE),
        (cache, cache + "\n" + web("folio-inserts.js")),
        (index, index + "\n    recordPlates(book,titles);"),
        ("  if(!change)return;" + tail,
         "  if(!change)return interveningPlates(a,x,k,b,y,l,old,fresh);" + tail),
        (note, web("folio-chapters.js") + note),
        (check, " if(!matched)return false;\n if(!await sameParent(a,u,em,b,v,en)&&\n"
                "    (paragraph||!await longerChapter(a,row,u,em,b,y,v,en)))return false;"),
    ])


def explain(page):
    title = '    case "entered_reply":return "这段话到了作者回复里";'
    ask = '    case "entered_reply":return "请确认笔记指的是原文，还是回复里的引文。";'
    return replace_once(page, [
        (title, title + '\n    case "possible_reply":return "这里可能引用了审稿意见";'
                        '\n    case "possible_report":return "旧版这里可能是回复里的引文";'),
        (ask, ask + '\n    case "possible_reply":return "新版的附录里有两处作者回复的图表。请核对这条笔记指向哪一处。";'
                    '\n    case "possible_report":return "旧版的附录里有作者回复的图表。请确认笔记仍适用于新版。";'),
        ('function captionProof(row){',
         'function captionProof(row){\n  if(row?.chapterWitness&&row.status==="same"&&originalCandidate(row))'
         'return "两版的章名和小节标题都只出现一次。高亮里的连字符保留了，只有换行位置不同。";'),
    ])


def guarded(data):
    source = ROOT / "qa/PageFerry-Reports.html"
    old = source.read_bytes()
    if digest(old) != SOURCE or core(data) != core(old) or data.count(core(old)) != 1:
        raise ValueError("Unexpected review comparison input")
    replay = words(old.decode()).encode()
    if digest(replay) != MEASURED or digest(core(replay)) != ALIGNMENT:
        raise ValueError("The registered word reader did not reproduce")
    reader = data.replace(core(old), core(replay), 1)
    final = chapters(replay.decode()).encode()
    if digest(final) != FINAL_READER or digest(core(final)) != FINAL_ALIGNMENT:
        raise ValueError("The registered chapter reader did not reproduce")
    result = explain(reader.replace(core(replay), core(final), 1).decode()).encode()
    if b"window.testing" in result or core(result) != core(final):
        raise ValueError("Unexpected change to the public matcher")
    for path, blob in [(source.with_name("PageFerry-Words.html"), replay),
                       (source.with_name("PageFerry-Chapters.html"), final),
                       (DIST / "PageFerry-Reports.html", data),
                       (DIST / "PageFerry-Words.html", reader)]:
        if path.is_symlink() or path.parent.is_symlink():
            raise ValueError("Unexpected symlink in comparison path")
        path.write_bytes(blob)
    return result
