"""Add explicit manual review after matching. No change to the measured reader."""
import re

from build_offline import ROOT, digest
from folio_counters import core, replace_once
from folio_reports import web

SOURCE = "52881856db561543753bcb761c33b2905b6c6459560172b7bcbcfdb9efff20cb"
BRIDGE = "c1ea0e125300419d4d36e9c59278e89437d8d10a847ae1dae627f2489581485f"


def module():
    program = (ROOT / "_build/js/release/build/bridge/sheet/sheet.js").read_bytes()
    if digest(program) != BRIDGE:
        raise ValueError("Recheck the manual review module")
    body, export = program.decode("utf-8").rstrip().rsplit("\nexport ", 1)
    fields = {}
    if not (export.startswith("{ ") and export.endswith(" }")):
        raise ValueError("Unexpected sheet bridge")
    for item in export[2:-2].split(", "):
        fn, name = item.split(" as ")
        if name in fields or not re.fullmatch(r"[A-Za-z0-9_$]+", fn):
            raise ValueError("Unexpected review function")
        fields[name] = fn
    if set(fields) != {"openSheet", "current", "mark", "back", "count", "choice", "finish", "passages"}:
        raise ValueError("Unexpected manual review exports")
    api = ",".join(f"{name}:{fn}" for name, fn in fields.items())
    return "const proofSheets=(()=>{\n" + body + "\nreturn {" + api + "};\n})();\n"


def guarded(data):
    if digest(data) != SOURCE:
        raise ValueError("Expected the verified print reader")
    end = '</style>\n<script type="module">'
    start = "function showCutDesk(catalog,current){"
    launch = "    showCutDesk(catalog,current);"
    source = module() + web("folio-sheet.js")
    if "</script" in source.lower():
        raise ValueError("Unexpected script ending")
    page = replace_once(data.decode("utf-8"), [
        (end, web("folio-sheet.css") + "\n" + end),
        (start, source + "\n" + start),
        ('<h3>有几百条批注怎么办？</h3>',
         '<h3>待办太多，能连续看吗？</h3><p>在“改动总览”里试试“连续对读”。'
         '每次只看一条高亮的两版原文。点“选入”或“稍后”，读完一组再确认。'
         '关闭会清空本组选择。确认后可按组撤销。'
         '有多个位置、与别的批注冲突或无法可靠显示的条目请单独核对。'
         '在“断词换行”中也可以先并排查看，勾选读过的条目。</p>'
         '<h3>有几百条批注怎么办？</h3>'),
        (launch, launch + "\n    offerSheets(shown,current);"),
        ('  if(location.hash!=="#slips"||readingOnly',
         '  const seeSheet=location.hash==="#proofs";\n'
         '  if((!seeSheet&&location.hash!=="#slips")||readingOnly'),
        ('    if(project?.isDemo&&project.rows.length===3)openCutDesk();',
         '    if(project?.isDemo&&project.rows.length===3){\n'
         '      if(seeSheet)openProofDemo();else openCutDesk();\n    }'),
        ('if(location.hash==="#slips")window.addEventListener("load",openCutExample',
         'if(["#slips","#proofs"].includes(location.hash))window.addEventListener("load",openCutExample'),
        ('  modal("断词校对 · "+rows.length+" 条",body,actions,"slipDesk");',
         '  modal("断词校对 · "+rows.length+" 条",body,actions,"slipDesk");\n'
         '  const readHere=offerPageProofs(book,rows.map(t=>t.r));'),
        ('    for(const el of jumps)el.disabled=!!n;',
         '    for(const el of jumps)el.disabled=!!n;\n    if(readHere)readHere.disabled=!!n;'),
    ]).encode()
    if b"window.testing" in page or core(page) != core(data):
        raise ValueError("Manual review changed the registered matching program")
    return page
