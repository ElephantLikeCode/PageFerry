"""Compose the paper-reading desk over an exact, unmodified 0.12.5 release."""
import json,sys,hashlib,re,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
TOOL=ROOT/"tools"
def digest(data):
    return hashlib.sha256(data).hexdigest()
def text(name):
    return (TOOL/name).read_bytes().decode("utf-8").replace("\r\n","\n").rstrip()
def once(base,old,new):
    if base.count(old)!=1:raise ValueError((old[:62],base.count(old)))
    return base.replace(old,new)
def assemble():
    raw=(ROOT/'dist/PageFerry-Check.html').read_bytes()
    if digest(raw)!="293237f0b2adaa23ba1928279e9bc7840ec8025172eb0d2944999540268dcaee":raise ValueError("Rebuild the base reader.")
    source=raw.decode('utf-8')
    fixture=subprocess.check_output(["node","tools/folio-study.mjs"],cwd=ROOT).decode("ascii")
    assert len(json.loads(fixture))==2 and all(re.fullmatch(r'[A-Za-z0-9+/=]+',s)for s in json.loads(fixture))
    overlay=once(text("study.js"),"__SHORT_PAPER__",fixture)
    begin=source.index('  <figure class="specimen">')
    end=source.index('  </figure>',begin)+len('  </figure>')
    edits=[
      (source[begin:end],text("study-cover.html")),
      ('<title>页渡 PageFerry · 双页对读</title>','<title>页渡 PageFerry · 论文对读</title>'),
      ('点开改动的词，看原页上的位置。','把旧稿里的高亮和笔记复制到新稿，另存为副本。'),
      ('if(!breakPreview)return harbourExample(true);','if(!breakPreview)return openReadingStudy(true);'),
      ('function paint(){',overlay+'\nfunction paint(){'),
      ('  if($("finish"))listen("finish",exportOptions);\n}', '  if($("finish"))listen("finish",exportOptions);\n  describeReading(row);\n}'),
      ('</head>','<style>\n'+text("study.css")+'\n</style>\n</head>'),
    ]
    page=source
    for anchor,edit in edits:page=once(page,anchor,edit)
    restored=page
    for anchor,edit in edits[::-1]:restored=once(restored,edit,anchor)
    assert restored.encode("utf-8")==raw
    return page.encode('utf-8')

def write(binary,stem):
    if not re.fullmatch(r"[A-Za-z0-9-]{1,55}",stem):raise ValueError("Unexpected name")
    dest=ROOT/"dist"/(stem+".html")
    if dest.is_symlink()or dest.parent.is_symlink():raise ValueError("Use a clean dist")
    if not dest.exists():
        with dest.open("xb") as handle:handle.write(binary)
    if dest.read_bytes()!=binary:raise FileExistsError("Choose an unused name")
    print(dest.name,digest(binary))
if __name__=="__main__":
    if not __debug__:raise RuntimeError("Enable assertions")
    write(assemble(),sys.argv[1]if len(sys.argv)>1 else "PageFerry-Study")
