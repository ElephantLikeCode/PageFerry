"""Build the guarded reader from the verified comparison, preserving the replays."""
from base64 import b64encode
import gzip
import re

from build_offline import ROOT, DIST, digest

CONTROL = "1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1"
MACHINE = "843637426c16bc1506771af8d32652b28490f0a470a97cd868542309c6f1fbc9"
CANDIDATE = "5185b1972c82fdf05487264e10b03cc6b14c2ffe65fb359f7268eefb151010ab"
ALIGNED = "be85cdbafee58831fdeb9cb6fc7f61b06b8ba531fa3479e33f9431a5ea875184"


def core(page):
    start = page.index(b"const DATA = {")
    stop = page.index(b"  return {a,b,rows,names};", start)
    return page[start:stop]


def replace_once(page, changes):
    result = page
    for old, new in changes:
        if result.count(old) != 1:
            raise ValueError("Unexpected reader input near " + old[:32])
        result = result.replace(old, new, 1)
    restored = result
    for old, new in reversed(changes):
        if restored.count(new) != 1:
            raise ValueError("Unexpected reader output near " + new[:32])
        restored = restored.replace(new, old, 1)
    if restored != page:
        raise ValueError("Unexpected changes outside the counter checks")
    return result


def extend(page):
    logic = (ROOT / "web/folio-counters.js").read_text("utf-8")
    from folio_previous import counter_module
    module = counter_module(ROOT, MACHINE)
    if digest(module) != MACHINE:
        raise ValueError("Check MoonBit version and Folio adapter")
    compressed = bytearray(gzip.compress(module, mtime=0, compresslevel=9))
    compressed[9] = 255
    if gzip.decompress(compressed) != module:
        raise ValueError("Wrong compressor")
    encoded = b64encode(compressed).decode("ascii")
    previous, = re.findall(r'"folio":"[A-Za-z0-9+/=]+"', page)
    function = "async function keptCompound("
    check = "    for(const twin of existing.get(target.page)||[]){"
    prior = "    if(!fact.uncertain&&fact.exact&&await unchangedParagraph(a,row,b,target)){"
    extended = prior.replace("&&await unchangedParagraph(a,row,b,target)",
                             "&&(await unchangedParagraph(a,row,b,target)||await numberedMargins(a,row,b,target))")
    addition = """    if(!fact.equivalent&&!fact.uncertain&&fact.exact&&await countCompound(a,row,b,target)){
      fact.equivalent=true;top.evidence=row.reason=fact.reason="retained_hyphen";
      row.changedHeading=null;row.status=fact.status="same";row.risks=fact.risks=[];
    }
"""
    return replace_once(page, [
        (previous, '"folio":"' + encoded + '"'),
        (function, logic + "\n" + function),
        (prior, extended),
        (check, addition + check),
    ])


def counter_strip(page):
    start = page.index("function editionStrip(row,reason,to)")
    stop = page.index("\n}", start) + 2
    section = page[start:stop]
    before = "  const slots=[];\n  for(let k=0;k<3;k++){"
    after = """  const slots=[];
  const prior=(from.page+1)+" of "+project.a.pages.length;
  const next=(to.page+1)+" of "+project.b.pages.length;
  const numbered=prior!==next&&[0,1,2].some(k=>line(pg,from,k)===prior&&line(q,to,k)===next);
  for(let k=0;k<(numbered?6:3);k++){"""
    omitted = '    if(!shared&&k>0||shared<4&&Math.max(a.length,b.length)>44)continue;'
    visible = """    const counter=numbered&&a===prior&&b===next;
    const title=numbered&&!counter&&shortFrontTitle(a,b);
    if(k>=3&&!title)continue;
    if(!counter&&!title&&(!shared&&k>0||shared<4&&Math.max(a.length,b.length)>44))continue;"""
    return replace_once(page, [(section, replace_once(section, [
        (before, after),
        (omitted, visible),
        ("{k,html,weight:shared/", "{k,html,counter,weight:(title?1:0)+shared/"),
        ("return slots.sort((a,b)=>b.weight-a.weight||a.k-b.k)[0].html;",
         "return compareFrontLines(from,to,slots);"),
    ]))])


def guarded(data):
    """Compile both pages. The public output has no instrumentation."""
    source = ROOT / "qa/PageFerry-Marks.html"
    baseline = source.read_bytes()
    if digest(baseline) != CONTROL or core(baseline) != core(data):
        raise ValueError("Unexpected QA or reader baseline")
    probe = extend(baseline.decode()).encode()
    if digest(probe) != CANDIDATE or digest(core(probe)) != ALIGNED:
        raise ValueError("Recheck the registered reader")
    page = counter_strip(extend(data.decode()))
    import subprocess
    note = (ROOT / "web/folio-counter-note.js").read_text("utf-8")
    sample = (ROOT / "web/folio-logbook.js").read_text("utf-8")
    payload = subprocess.check_output(["node", "tools/folio-counters.mjs"], cwd=ROOT).decode("ascii")
    if sample.count("LOGBOOK_SAMPLE_FILES") != 1 or not re.fullmatch(r'\["[A-Za-z0-9+/=]+","[A-Za-z0-9+/=]+"\]', payload):
        raise ValueError("Unexpected guide pages")
    sample = sample.replace("LOGBOOK_SAMPLE_FILES", payload)
    end = "</script>\n</body>"
    last = '["reviewExample","审稿与回复","一条意见在回复里又出现了，笔记跟哪一处？"]'
    option = '["logbookExample","值班日志","两条都换了行，为什么只自动迁移一条？"]'
    act = '      else if(id==="reviewExample")void reviewExample(true);'
    insert = "function showFolioEvidence(container){"
    variable = "  const r=rowAt(),words=shownBreak(r);"
    place = '    r&&originalCandidate(r)&&["retained_hyphen","symbol_boundary","parallel_quote"].includes(r.reason)?folioEvidence(r):'
    message = 'paint();toast("没有可自动迁移的批注，请核对原文和位置。");return;'
    change = '  heading.insertAdjacentHTML("afterend",diff);'
    banner = '<div id="autoStatus" hidden>'
    inline = '<div id="manualStatus" role="status" hidden></div>'
    painted = '  hide("autoStatus",!auto);'
    clear = '  hide("manualStatus");'
    show = ('paint();hide("manualStatus",false);'
            'setText("manualStatus","未自动迁移。请先核对原文和位置。");return;')
    page = replace_once(page, [
        (end, "\n" + sample + "\n" + end),
        (last, last + ",\n    " + option),
        (act, act + '\n      else if(id==="logbookExample")void logbookExample(true);'),
        (banner, inline + "\n    " + banner),
        (message, show),
        (change, change + "\n  besideTitle(container,row);"),
        (painted, painted + "\n" + clear),
        ("</style></head>", "\n.folioChange .frontCounter{margin-top:6px;font:13px/1.6 var(--ui);color:var(--muted);overflow-wrap:anywhere}#manualStatus{flex:none;padding:9px clamp(14px,2.6vw,50px);border-bottom:1px solid var(--rule);font:13px/1.5 var(--ui);color:var(--muted)}.deskPage>.note.underTitle{padding:0;border:0;margin:7px 0 14px}\n</style></head>"),
        (insert, note + "\n" + insert),
        (variable, variable + "\n  const counterNote=counterEvidence(r);"),
        (place, '    counterNote?counterNote:\n' + place),
    ])
    result = page.encode()
    if b"window.testing" in result or core(result) != core(probe):
        raise ValueError("Reader and registered test do not share a matcher")
    for path, content in [(source.with_name("PageFerry-Counters.html"), probe),
                          (DIST / "PageFerry-Reviews.html", data)]:
        if path.is_symlink() or path.parent.is_symlink():
            raise ValueError("Refusing to follow a replay symlink")
        path.write_bytes(content)
    return result


def compound_view(data):
    """Add a reversible reading hint after the frozen reader has run."""
    page = data.decode()
    source = ROOT / "_build/js/release/build/bridge/compound/compound.js"
    compiled = source.read_text("utf-8").rstrip()
    export = re.search(
        r"export\s*\{\s*([a-zA-Z0-9_$]+)\s+as\s+compoundContext,\s*"
        r"([a-zA-Z0-9_$]+)\s+as\s+compoundReadings\s*;?\s*\};?$", compiled)
    if not export or re.search(r"^(?:import|export)\b|</script", compiled[:export.start()], re.M):
        raise ValueError("Unexpected compound preview module")
    script = ("const [compoundContext,compoundReadings]=(()=>{\n" + compiled[:export.start()] +
              "\nreturn [" + export[1] + "," + export[2] + "];\n})();")
    view = (ROOT / "web/folio-compound-view.js").read_text("utf-8")
    place = "function shownBreak(r){\n  if(!r||!originalCandidate(r))return [];"
    detail = "  const counterNote=counterEvidence(r);"
    message = '    counterNote?counterNote:'
    key = '      const [label,al,bl,ar,br]=slipEngine(...u,...v);\n      Object.assign(memo,{u,v,label,al,bl,ar,br});'
    printed = """      const literal=printedDeskSelection(r,u,v);
      const [label,al,bl,ar,br]=literal?.check||slipEngine(...u,...v);
      Object.assign(memo,{u,v,label,al,bl,ar,br,literal});"""
    reason = '      !["scope","surrounding","slot"].includes(r.reason)||'
    check = """      (memo.literal?(r.reason!=="typography"||r.status!=="review"||
        r.risks.length!==1||r.risks[0]!=="typography"||!(r.choices[0].context_score>=95)):
        !["scope","surrounding","slot"].includes(r.reason))||"""
    risk = '        r.risks.some(x=>!["scope","surrounding","revision"].includes(x))||'
    anchor = 'function prefixPreview('
    if view.count(anchor) != 1:
        raise ValueError("Unexpected preview source")
    page = replace_once(page, [
        (place, script + "\n" + view + "\n" + place +
         "\n  const moved=printedSelection(r);\n  if(moved.length===2)return moved;"),
        (detail, detail + "\n  const split=prefixPreview(r);\n  if(split){offerFullWord(head,r,split);return}"),
        (message, message + '\n    r&&r.reason==="typography"&&printedSelection(r).length===2?'
         '"两版都印了连字符。请核对换行处和这条笔记。":'),
        (key, printed),
        (reason, check),
        (risk, risk.replace("r.risks.some", "!memo.literal&&r.risks.some")),
        ('const selected=m.label==="same"||', 'const selected=m.literal?printedDeskQuote(m.literal.quote):m.label==="same"||'),
        ("可勾选条目在拼合断词后，选区及前后各 72 个字符一致。", "可勾选项核对了选区及前后各 72 个字符，词内原有的连字符保留。"),
        ("</style></head>", "\n.prefixChoice bdi{font:600 1.12em var(--print);overflow-wrap:anywhere}"
         ".prefixChoice button{white-space:normal}\n</style></head>"),
    ])
    result = page.encode()
    if b"window.testing" in result or core(result) != core(data):
        raise ValueError("The compound preview must not change matching")
    return result
