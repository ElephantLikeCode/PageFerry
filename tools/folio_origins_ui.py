"""Let readers inspect a disagreement between printed review headings."""

import subprocess

from build_offline import ROOT, digest
from folio_counters import core, replace_once
from folio_reports import web
from folio_line import single_export

TRACE = "e21997dd27f8393cc1b9592423e04a3fd7ffa14785874d99954e55328201bbd0"
MEASURE = "d5d4f0ecb97688b134bfb89466514e3854db2d43f29e07f71fd74e5ec5324e68"
TIDE = "1a7ee47c4065ae0586a79eba4ca8d278b13a5adf5ae658fb5cec692e0aedf91c"
BASE = "fb421f5cbee696193ffc1c978e55873ce714b9a848cdce283f86d44ac24ca460"


def guarded(data):
    if digest(data) != BASE:
        raise ValueError("Unexpected reader before the section index")
    compiler = single_export("context/context.js", TRACE, "quotedContext")
    compiler += single_export("measure/measure.js", MEASURE, "followingMeasure")
    files = subprocess.check_output(["node", "tools/folio-tidelog.mjs"], cwd=ROOT)
    if digest(files) != TIDE:
        raise ValueError("Recheck the tide log demonstration")
    compiler += 'const TIDE_FILES=' + files.decode("ascii") + ';\n'
    css = '</style>\n<script type="module">'
    display = 'function showFolioEvidence(container){'
    back = '  let current="all",start=0;'
    turn = '    put("indexTurn",shown.length>perPage?'
    jump = '    closeModal();resetSearch();mode="all";setView("text");navigate(Number(button.dataset.jump));'
    result = replace_once(data.decode(), [
        ('  aligned:"原文和前后文一致。",', '  aligned:"已定位到新版，请抽查原页。",'),
        ('  if(reason==="aligned")return "标记和前后文都吻合。";',
         '  if(reason==="aligned")return followingClue(r)?"选区文字一致。后一句的测量值有变，请核对原笔记。":"已定位到新版，请结合前后文使用这条笔记。";'),
        ('  return r.page!==chosen(r).page?"原句换了页":"原句未改";',
         '  if(followingClue(r))return "后一句的数字变了";\n'
         '  return r.page!==chosen(r).page?"选区换了页":"已定位到新版";'),
        ('  return cue?{kind:"cue",text:cue}:null;',
         '  return cue?{kind:"cue",text:cue}:followingClue(r);'),
        ('["letterExample","灯塔来信","第 4 页一字未改，为什么要回到第 2 页？"]',
         '["letterExample","灯塔来信","第 4 页一字未改，为什么要回到第 2 页？"],\n'
         '    ["tideExample","潮位校样","批注写着 12 厘米。新版哪一处改成了 18 厘米？"]'),
        ('else if(id==="letterExample")void letterExample(true);',
         'else if(id==="letterExample")void letterExample(true);\n'
         '      else if(id==="tideExample")void tideExample(true);'),
        (css, web("folio-origins.css") + css),
        (display, compiler + web("folio-origins.js") + '\n' + display + '''
  showOriginalEvidence(container);
  const head=container.querySelector(".deskPage > .readLabel");
  if(head&&rowAt())addOriginLinks(head,rowAt());
}
function showOriginalEvidence(container){'''),
        ('function openOverview() {', 'function openOverview(returning) {'),
        ('    return {r,group,clue,words};', '''    const origin=originHint(r);
    if(origin)totals.origins=(totals.origins||0)+1;
    return {r,group,clue,words,origin};'''),
        (back, back + '''
  const restore=originVisits.has(returning)&&project.rows[returning.index]===returning;
  if(restore&&totals.origins){
    current="origins";
    const i=catalog.filter(v=>v.origin).findIndex(v=>v.r===returning);
    start=Math.floor(Math.max(0,i)/perPage)*perPage;
  }'''),
        ('current==="all"||current===v.group', 'current==="all"||current==="origins"&&v.origin||current===v.group'),
        ('cue:"用词与符号",repeats:', 'cue:"用词与符号",origins:"核对出处",repeats:'),
        ('.map(({r,group,clue,words})=>', '.map(({r,group,clue,words,origin})=>'),
        ("(current==='wrap'?'<span class=\"indexBreak\"", "(current==='origins'?sourceLine(origin):current==='wrap'?'<span class=\"indexBreak\""),
        (turn, '    sourceCaption($("indexRows"),current,shown);\n' + turn),
        (jump, '''    const visit=project.rows[Number(button.dataset.jump)];
    if(current==="origins"&&visit)originVisits.add(visit);
''' + jump),
        ('  renderIndex();\n}\n\n// Explain why', '''  renderIndex();
  if(restore&&current==="origins"){
    const mark=$("indexRows").querySelector('[data-jump="'+returning.index+'"]');
    if(mark){
      mark.focus({preventScroll:true});
      mark.scrollIntoView({block:"nearest"});
    }
  }
}

// Explain why'''),
    ]).encode()
    if core(result) != core(data):
        raise ValueError("The section index changed the measured matcher")
    return result
