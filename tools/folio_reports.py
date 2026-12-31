"""Build a reader with the same matcher as the registered offline trial."""
from base64 import b64encode
import gzip
import re
import subprocess

from build_offline import ROOT, DIST, digest
from folio_counters import CANDIDATE as SOURCE, core, replace_once

MACHINE = "8bde69e64718c2f7f59761771141fb1a2fa75a1305d8f8906e703aa42f80f5a4"
MEASURED = "1552311fea6d0057ee12c8472fd0891164e6e1c76de893b7056aeed3d4f1f190"
ALIGNMENT = "a10a8bfb62cae4f73ab0acb8c9886ebd110fc0e85e6042263e0a842b7400e7e3"


def web(name):
    return (ROOT / "web" / name).read_text("utf-8")


def extend(page):
    from folio_previous import reports_module
    module = reports_module(ROOT, MACHINE)
    if digest(module) != MACHINE:
        raise ValueError("Recheck the measured MoonBit engine")
    packed = bytearray(gzip.compress(module, compresslevel=9, mtime=0))
    packed[9] = 255
    if gzip.decompress(packed) != module:
        raise ValueError("Unrecognized compressor")
    compiled = b64encode(packed).decode("ascii")
    previous, = re.findall(r'"folio":"[A-Za-z0-9+/=]+"', page)
    point = "async function countCompound("
    logic = web("folio-ancestors.js") + "\n" + web("folio-figures.js") + "\n"
    word = "    if(!fact.equivalent&&!fact.uncertain&&fact.exact&&await countCompound(a,row,b,target)){"
    supported = ("(await countCompound(a,row,b,target)||await underSameHeading(a,row,b,target)"
                 "||await supportedFigure(a,row,b,target,'compound'))")
    passage = "await numberedMargins(a,row,b,target)"
    division = "await pairedWrap(a,row,b,target)||await verifyLongMargins(a,row,b,target)"
    before = "function separateQuotations(a,b,rows){"
    guard = "  guardReaderRows(rows,b);"
    return replace_once(page, [
        (previous, '"folio":"' + compiled + '"'),
        (point, logic + point),
        (word, word.replace("await countCompound(a,row,b,target)", supported)),
        (passage, passage + "||await underSameHeading(a,row,b,target,true)"
                           "||await supportedFigure(a,row,b,target,'passage')"),
        (division, division + "||await supportedFigure(a,row,b,target,'break')"),
        (before, web("folio-review-outline.js") + "\n" + before),
        (guard, "  guardReportedQuotes(a,b,rows);\n" + guard),
    ])


def explain(page):
    sample = web("folio-letters.js")
    payload = subprocess.check_output(["node", "tools/folio-letters.mjs"], cwd=ROOT).decode("ascii")
    if sample.count("LETTER_SAMPLE_FILES") != 1 or not re.fullmatch(r'\["[A-Za-z0-9+/=]+","[A-Za-z0-9+/=]+"\]', payload):
        raise ValueError("Unexpected letter example")
    sample = sample.replace("LETTER_SAMPLE_FILES", payload)
    last = '["logbookExample","值班日志","两条都换了行，为什么只自动迁移一条？"]'
    option = '["letterExample","灯塔来信","第 4 页一字未改，为什么要回到第 2 页？"]'
    action = '      else if(id==="logbookExample")void logbookExample(true);'
    end = "</script>\n</body>"
    label = "function readingTitle(r,reason){"
    hint = "function readingHint(r,reason,signals) {"
    note = "  const counterNote=counterEvidence(r);"
    issue = '  heading_change:"标题有变化。请核对这条笔记是否仍适用于新版。",'
    button = "  const split=prefixPreview(r);"
    return replace_once(page, [
        (last, last + ",\n    " + option),
        (action, action + '\n      else if(id==="letterExample")void letterExample(true);'),
        (end, "\n" + sample + "\n" + end),
        (issue, issue + '\n  review_context:"请核对审稿意见和作者回复里的引文。",'),
        (label, web("folio-letter-view.js") + "\n" + label +
         '\n  if(reason==="review_context"&&originalCandidate(r))return letterQuestion(r);'),
        (hint, hint + '\n  if(reason==="review_context"&&originalCandidate(r))return letterHintFor(r);'),
        ('  const heading=container.querySelector(".frontCounter")?.closest(".folioChange");',
         '  const heading=container.querySelector(".frontCounter")?.closest(".folioChange")||container.querySelector(".letterSource");'),
        ("  const sections=sectionPair(row);",
         "  const sections=sectionPair(row);\n  const reportParts=differentQuotations(row);"),
        ("(sections?sections[i]:type);",
         "(reportNames[reportParts?.[i]]||(sections?sections[i]:type));"),
        (note, "  const counterNote=captionProof(r)||counterEvidence(r);"),
        (button, "  const letter=letterCue(r);\n  if(letter){inlineHeadings(head,r,letter);return}\n  if(r&&otherLetter(head,r))return;\n" + button),
        ("</style></head>", "\n" + web("folio-letter-view.css") + "\n</style></head>"),
    ])


def guarded(data):
    # Reproduce the old measurement, install the verified replacement,
    # then add the reading controls and synthetic PDFs outside the matcher.
    source = ROOT / "qa/PageFerry-Counters.html"
    old = source.read_bytes()
    if digest(old) != SOURCE or core(old) != core(data):
        raise ValueError("Unexpected counter baseline")
    replay = extend(old.decode()).encode()
    if digest(replay) != MEASURED or digest(core(replay)) != ALIGNMENT:
        raise ValueError("Check the registered report comparison")
    if data.count(core(old)) != 1:
        raise ValueError("Expected one matcher")
    reader = data.replace(core(old), core(replay), 1)
    result = explain(reader.decode()).encode()
    if b"window.testing" in result or core(result) != core(replay):
        raise ValueError("Report example changed the matching code")
    for path, content in [(source.with_name("PageFerry-Reports.html"), replay),
                          (DIST / "PageFerry-Counters.html", data)]:
        if path.is_symlink() or path.parent.is_symlink():
            raise ValueError("Refusing to follow a replay symlink")
        path.write_bytes(content)
    return result
