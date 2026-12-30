"""Pack a checked Folio build separately from the Desk release."""
import io
from zipfile import ZipFile, ZipInfo
from build_offline import ROOT, DIST, NOTICES, digest

# Prior preview and the Mooncakes 0.10.0 reader remain at their original commits.
pins = {
    "PageFerry-Folio.html": "5f9aff27d0fbc7bb6e2064e269d74af791071945bc79d2ca026e02aeb3a032ca",
    "evidence.html": "974d4d3ee5e252ea527eee14f5ce802dd624d088da9d25ccf341e87d109f4a79",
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
