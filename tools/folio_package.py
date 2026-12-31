"""Pack a checked Folio build separately from the Desk release."""
import io
from zipfile import ZipFile, ZipInfo
from build_offline import ROOT, DIST, NOTICES, digest

# Prior preview and the Mooncakes 0.10.0 reader remain at their original commits.
pins = {
    "PageFerry-Folio.html": "5f9aff27d0fbc7bb6e2064e269d74af791071945bc79d2ca026e02aeb3a032ca",
    "evidence.html": "4e6cea434998385b99e6f2fd3e4674dcce50522db2ef7cf236f287b6b1093482",
}


def home(source):
    """Assemble the start screen without recompiling the scored reader."""
    def part(name):
        return (ROOT / "web" / name).read_text(encoding="utf-8").rstrip()
    def once(before, after):
        nonlocal page
        if page.count(before) != 1:
            raise ValueError("Check start screen template: " + before[:32])
        page = page.replace(before, after, 1)

    page = source.decode("utf-8")
    start = page.index('    <div class="sampleIndex">')
    once(page[start:page.index("\n    <noscript>", start)], "    " + part("folio-examples.html").replace("\n", "\n    "))
    foot = page.index('  <button type="button" id="slipsDemo" class="textLink">')
    once(page[foot:page.index('  <button id="moreInfo"', foot)], "")
    once("</style></head>", "\n" + part("folio-examples.css") + "\n</style></head>")
    once('  hide("replyDemo",readingOnly||!!a||!!b);',
         '  hide("folioExamples",readingOnly||!!a||!!b);\n'
         '  hide("singleSamples",!readingOnly||!!a||!!b);')
    for func, sample in (("openPanels", "panels"), ("equationExample", "formula")):
        once(f'async function {func}(){{\n  if(location.hash!=="#{sample}"||',
             f'async function {func}(fromHome=false){{\n  if((fromHome!==true&&location.hash!=="#{sample}")||')
    once("</script>\n</body>", "\n" + part("folio-examples.js") + "\n</script>\n</body>")
    once("改写、疑似重复和无法定位的批注不会自动写入。确认后再导出，原件不变。",
         "文字重复时，前后文有时足以选出一处，也可能选错。请核对关键批注，导出后保留原件。"
         "</p><h3>怎么检查重复的句子？</h3><p>在“改动总览”里看“多处匹配”或“段落重复”。"
         "打开一条，点“对读”比较位置。留意原笔记、图号和上下文。"
         "已自动迁移的单段文字也能这样查看。想重选时可点“退回这条”。"
         "</p><h3>公式识别不全怎么办？</h3><p>在“另找位置”中点“对照旧框”。"
         "仅部分短选区可用。同页画面相似时，请看两个框中的符号和相邻文字，再决定是否保留。")
    result = page.encode("utf-8")
    start = result.index(b"const DATA = {")
    stop = result.index(b"  return {a,b,rows,names};", start)
    if digest(result[start:stop]) != "f3b5580ee1a6505a3f6065a29b0e05d2bd5253d6a23b152c496a6dd38ad55c9a":
        raise ValueError("Examples changed the alignment code")
    return result


def manual_search(data):
    """Extend the explicit search action. Preserve the scored page for replay."""
    import re
    bundle = ROOT / "_build/js/release/build/bridge/mixed/mixed.js"
    compiled = bundle.read_text(encoding="utf-8").rstrip()
    export = re.search(r"export\s*\{\s*([a-zA-Z0-9_$]+)\s+as\s+locateMixed\s*;?\s*\};?$", compiled)
    if not export or re.search(r"^(?:import|export)\b", compiled[:export.start()], re.M):
        raise ValueError("Unexpected mixed search module")
    engine = "const mixedEngine=(()=>{\n" + compiled[:export.start()] + "\nreturn " + export[1] + ";\n})();"
    handler = (ROOT / "web/folio-compounds.js").read_text("utf-8")
    needle = "function bindPrintedSearch(row,book,busy,open,clear){"
    changes = [
        (needle, engine + "\n" + handler + "\n" + needle),
        ("const {list,limited}=quotedSpans(book,row,q);",
         "const {list,limited}=withCompounds(book,row,q,quotedSpans(book,row,q));"),
        ('const label=(flags&1?" · 断词":"")', 'const label=(flags&4?" · 断词和连字符":flags&1?" · 断词":"")'),
        ('(list.some(v=>v.flags&1)?"拼合行末断词后，仍需核实连字符。":"");',
         '(list.some(v=>v.flags&4)?"有的词按换行拼合，有的仍带横线。请对照原页。":'
         'list.some(v=>v.flags&1)?"拼合行末断词后，仍需核实连字符。":"");'),
    ]
    page = data.decode("utf-8")
    for old, new in changes:
        if page.count(old) != 1:
            raise ValueError("Unexpected manual search template")
        page = page.replace(old, new, 1)
    inverse = page
    for old, new in reversed(changes):
        if inverse.count(new) != 1:
            raise ValueError("Unexpected manual search output")
        inverse = inverse.replace(new, old, 1)
    if inverse.encode() != data:
        raise ValueError("Reader changes outside the manual search")
    result = page.encode()
    start = result.index(b"const DATA = {")
    stop = result.index(b"  return {a,b,rows,names};", start)
    if digest(result[start:stop]) != "f3b5580ee1a6505a3f6065a29b0e05d2bd5253d6a23b152c496a6dd38ad55c9a":
        raise ValueError("Manual search changed the alignment code")
    return result


def exercise(data):
    """Link one mixed search exercise from the existing examples dialog."""
    import re
    bundle = ROOT / "_build/js/release/build/bridge/explain/explain.js"
    compiled = bundle.read_text(encoding="utf-8").rstrip()
    export = re.search(r"export\s*\{\s*([a-zA-Z0-9_$]+)\s+as\s+explainMixed\s*;?\s*\};?$", compiled)
    if not export or re.search(r"^(?:import|export)\b", compiled[:export.start()], re.M):
        raise ValueError("Unexpected break explanation module")
    engine = "const explainBreaks=(()=>{\n" + compiled[:export.start()] + "\nreturn " + export[1] + ";\n})();"
    import subprocess
    pair = subprocess.check_output(["node", "tools/folio-piers.mjs"], cwd=ROOT).decode("ascii")
    exercise_js = (ROOT / "web/folio-piers.js").read_text("utf-8").rstrip()
    if exercise_js.count("PIER_SAMPLE_FILES") != 1:
        raise ValueError("Mixed example template changed")
    exercise_js = exercise_js.replace("PIER_SAMPLE_FILES", pair)
    last = '["demo","笔记和回复","看看回复是否还跟着原来的笔记。"]'
    entry = '["pierExample","两座栈桥","同一句话断成三行，哪一处说的是东栈桥？"]'
    invoke = '      $(id).click();'
    marker = "</script>\n</body>"
    css = (ROOT / "web/folio-breaks.css").read_text("utf-8")
    details = (ROOT / "web/folio-breaks.js").read_text("utf-8")
    show = '    const hits=$("hits");\n    hits.scrollTop=0;\n    if(!list.length)hide("hits");'
    edits = [
        ("</style></head>", "\n" + css + "\n</style></head>"),
        (show, show + "\n    describeBreaks(book,row,list,hits);"),
        (last, last + ",\n    " + entry),
        (invoke, "      if(id===\"pierExample\")void pierExample(true);\n      else $(id).click();"),
        (marker, "\n" + engine + "\n" + details + "\n" + exercise_js + "\n" + marker),
    ]
    page = data.decode()
    for old, new in edits:
        if page.count(old) != 1:
            raise ValueError("Example hook changed: " + old[:30])
        page = page.replace(old, new, 1)
    prior = page
    for old, new in reversed(edits):
        prior = prior.replace(new, old, 1)
    if prior.encode() != data:
        raise ValueError("Sample changed the search function")
    return page.encode()


def with_headings(data):
    """Add literal headings to the optional place comparison only."""
    import re
    import subprocess
    compiled = (ROOT / "_build/js/release/build/bridge/headings/headings.js").read_text("utf-8").rstrip()
    export = re.search(r"export\s*\{\s*([a-zA-Z0-9_$]+)\s+as\s+headingCues\s*;?\s*\};?$", compiled)
    if not export or re.search(r"^(?:import|export)\b|</script", compiled[:export.start()], re.M):
        raise ValueError("Unexpected section heading module")
    script = "const headingCues=(()=>{\n" + compiled[:export.start()] + "\nreturn " + export[1] + ";\n})();"
    logic = (ROOT / "web/folio-sections.js").read_text("utf-8")
    sample = (ROOT / "web/folio-reviews.js").read_text("utf-8")
    if sample.count("REVIEW_SAMPLE_FILES") != 1:
        raise ValueError("Review example template changed")
    files = subprocess.check_output(["node", "tools/folio-reviews.mjs"], cwd=ROOT).decode("ascii")
    sample = sample.replace("REVIEW_SAMPLE_FILES", files)
    css = (ROOT / "web/folio-sections.css").read_text("utf-8")
    cursor = '  const {cues,text,spans}=info;'
    title = "(title?'<bdi>'+esc(short(title,35))+'</bdi>':'')"
    last = '["pierExample","两座栈桥","同一句话断成三行，哪一处说的是东栈桥？"]'
    entry = '["reviewExample","审稿与回复","一条意见在回复里又出现了，笔记跟哪一处？"]'
    action = '      if(id==="pierExample")void pierExample(true);'
    marker = "</script>\n</body>"
    intro = "(repeated?passageLegend(repeated,hasClue):automatic?\"\":legend)+print(text[0],0)"
    changes = [
        (cursor, cursor + "\n  const sections=visibleSectionCues(info);"),
        (title, "placeHeading(sections[i],title)"),
        (intro, "(repeated?passageLegend(repeated,hasClue,sections):automatic?\"\":legend)"
                "+narrowComparison(sections,spans)+print(text[0],0)"),
        ("function passageLegend(group,hasClue){", "function passageLegend(group,hasClue,sections){"),
        ('const ref=tag?', 'const ref=sections.length?"两处附近的标题不同，请核对出处。":tag?'),
        (last, last + ",\n    " + entry),
        (action, action + '\n      else if(id==="reviewExample")void reviewExample(true);'),
        ("</style></head>", "\n" + css + "\n</style></head>"),
        (marker, "\n" + script + "\n" + logic + "\n" + sample + "\n" + marker),
    ]
    page = data.decode("utf-8")
    for old, new in changes:
        if page.count(old) != 1:
            raise ValueError("Unexpected comparison template: " + old[:28])
        page = page.replace(old, new, 1)
    check = page
    for old, new in reversed(changes):
        check = check.replace(new, old, 1)
    result = page.encode()
    start = result.index(b"const DATA = {")
    stop = result.index(b"  return {a,b,rows,names};", start)
    if (check.encode() != data or
            digest(result[start:stop]) != "f3b5580ee1a6505a3f6065a29b0e05d2bd5253d6a23b152c496a6dd38ad55c9a"):
        raise ValueError("Changes outside the comparison and sample")
    return result



def pack():
    files = {}
    for name, expected in pins.items():
        folder = DIST / "reader" if name == "PageFerry-Folio.html" else DIST
        data = (folder / name).read_bytes()
        if digest(data) != expected or b"window.testing" in data or b"PageFerry/0.9.9 (local" in data:
            raise ValueError(f"Unexpected reader or compiler version: {name}")
        files[name] = data
    reader = home(files["PageFerry-Folio.html"])
    if digest(reader) != "5cd8f63e93b11d34237ecd2e0dd2ca070584cf8ddcb95ebffcb91da3c33b9fc5":
        raise ValueError("Review the public reader before packaging")
    replay = DIST / "PageFerry-Paired.html"
    if replay.is_symlink() or DIST.is_symlink():
        raise ValueError("Refusing to follow a replay symlink")
    replay.write_bytes(reader)
    reader = manual_search(reader)
    if digest(reader) != "b69d009b8b1a39f192e7c5eeed3c7fdbe9cf1c8f11dfb8c43a5ed9715a005a6a":
        raise ValueError("Check the explicit search and the release compiler")
    reader = exercise(reader)
    if digest(reader) != "8606b220a853416a69212a76a57e8de0ed9bf842a74f678711f548cf96d44cf8":
        raise ValueError("Check the explanation and example page")
    sample = DIST / "PageFerry-Piers.html"
    if sample.is_symlink():
        raise ValueError("Refusing to follow a sample symlink")
    sample.write_bytes(reader)
    reader = with_headings(reader)
    if digest(reader) != "8ddfdb4aac0dd9b84fe4f9238bad6289658081cc9a00e7d5e615de7829868463":
        raise ValueError("Check the heading comparison and reading exercise")
    import folio_counters
    reader = folio_counters.guarded(reader)
    if digest(reader) != "59ce835b4a90c9916837dbc7b6d53ca5e3bbf57861fcfde33b7653d597f4ed9e":
        raise ValueError("Check the reflow reader and displayed page-counter evidence")
    reader = folio_counters.compound_view(reader)
    if digest(reader) != "4aa36c7043079a6b7580a82ebf50e0191760a5041181e5d6d9797edd745f4751":
        raise ValueError("Verify the compound selection and prefix preview")
    import folio_reports
    reader = folio_reports.guarded(reader)
    if digest(reader) != "a5989cc6b7bc352c1260747fd8c4f919674ba7902be448b2b3f0c00e30c89664":
        raise ValueError("Verify the printed section comparison and letter example")
    import folio_tokens
    reader = folio_tokens.guarded(reader)
    if digest(reader) != "e8142b4410674cd10050e1b0fab4263948576653ea2cafb7ca7b3f4fe43d8df8":
        raise ValueError("Check the word, chapter and response plate comparisons")
    import folio_print
    reader = folio_print.guarded(reader)
    if digest(reader) != "52881856db561543753bcb761c33b2905b6c6459560172b7bcbcfdb9efff20cb":
        raise ValueError("Check the complete-word, ligature and reply comparison")
    import folio_sheet
    reader = folio_sheet.guarded(reader)
    if digest(reader) != "e03ef2533e6ae8275348178dbc9f14aeee19cd51c054ff2158928064979e2795":
        raise ValueError("Recheck the continuous review window")
    import folio_line
    reader = folio_line.guarded(reader)
    if digest(reader) != "daea0c408f9bfdc1a41b6601f70255c3fbf199ce611cb8695b7aa95b7d6c927f":
        raise ValueError("Verify the shared-glyph projection")
    import folio_margins
    reader = folio_margins.guarded(reader)
    if digest(reader) != "93c63c4dc1af79bd2cff5562432674430fdf0f76fb0eb9a535945e5ac63cca25":
        raise ValueError("Recheck the confirmed hyphen and manuscript support")
    import folio_lens
    reader = folio_lens.guarded(reader)
    if digest(reader) != "fb421f5cbee696193ffc1c978e55873ce714b9a848cdce283f86d44ac24ca460":
        raise ValueError("Recheck the comparison of the two rendered PDF excerpts")
    import folio_origins_ui
    reader = folio_origins_ui.guarded(reader)
    if digest(reader) != "e918592cea71053222336c3205940a6faf0ab231852f70fb37e774c88a26524e":
        raise ValueError("Recheck the source and measurement comparisons")
    origin_replay = ROOT / "qa" / "PageFerry-Origins.html"
    if origin_replay.is_symlink() or origin_replay.parent.is_symlink():
        raise ValueError("Refusing to follow a replay symlink")
    origin_replay.write_bytes(reader)
    import folio_unpicked
    reader = folio_unpicked.guarded(reader)
    if digest(reader) != "33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe":
        raise ValueError("Recheck the unselected positions and bracketed numbers")
    import folio_chapters
    reader = folio_chapters.guarded(reader)
    import folio_chapter_desk
    reader = folio_chapter_desk.extend(reader)
    if digest(reader) != "864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb":
        raise ValueError("Recheck the role-preserving review sheet")
    print(digest(reader), " index.html")
    files["PageFerry-Folio.html"] = reader
    for name, source in NOTICES.items():
        if name == "START-HERE.txt":
            source = "docs/folio/START-HERE.txt"
        files[name] = (ROOT / source).read_bytes().replace(b"\r\n", b"\n")
    files["SHA256SUMS.txt"] = "".join(f"{digest(data)}  {name}\n" for name, data in files.items()).encode()
    buffer = io.BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    with ZipFile(buffer) as check:
        if check.testzip() or {name: check.read(name) for name in check.namelist()} != files:
            raise OSError("Folio contents differ after ZIP round trip")
    output = DIST / "PageFerry-Folio.zip"
    start = DIST / "index.html"
    if output.is_symlink() or start.is_symlink() or DIST.is_symlink():
        raise ValueError("Refusing to follow an output symlink")
    start.write_bytes(reader)
    output.write_bytes(buffer.getvalue())
    print(f"{digest(output.read_bytes())}  {output.name}")

if __name__ == "__main__":
    pack()
