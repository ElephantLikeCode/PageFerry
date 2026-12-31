"""Read held alternatives even when no destination has been chosen."""
from build_offline import digest
from folio_counters import core, replace_once
from folio_line import single_export
from folio_reports import web

BASE = "e918592cea71053222336c3205940a6faf0ab231852f70fb37e774c88a26524e"
PAIRS = "900eb3a6dfc2efb179f910ccfb2ea7d91c27342c4a19c637d262e7ffcd5e8566"


def guarded(data):
    if digest(data) != BASE:
        raise ValueError("Verify the source index before reading alternative headings")
    bridge = single_export("bracketscan/bracketscan.js", PAIRS, "adjacentBracketLabels")
    css = '</style>\n<script type="module">'
    start = 'function originHint(row){'
    idle = '    return;\n  }\n  const change=reviewMove(project.a,row.from,project.b,target);'
    choices = '  const sections=visibleSectionCues(info);'
    label = '      passageLine(repeated,i,title)+placeParagraph(t,cues,i)+jump+'
    result = replace_once(data.decode(), [
        (css, web("folio-unpicked.css") + css),
        (start, bridge + web("folio-unpicked.js") + '\n' + start),
        (idle, idle.replace("return;", "return unpickedSection(row);")),
        ('  if(mark.kind==="between"){\n    pair=bookHeadings', '''  if(mark.kind==="unpicked"){
    pair=bookHeadings(row,mark.change);
    pair[0].label="旧版批注";
    pair[1].pos=mark.copy;
    pair[1].label=mark.label+" ";
  }else if(mark.kind==="between"){
    pair=bookHeadings'''),
        ('    if(!mark.quote)link(mark.kind==="between"?',
         '    if(!mark.quote)link(mark.kind==="unpicked"?"核对候选标题":mark.kind==="between"?'),
        ('  if(!t||r.patch||r.strokes||visualMark(r)||!r.from)return null;',
         '  if(!t)return pairsClue(r);\n  if(r.patch||r.strokes||visualMark(r)||!r.from)return null;'),
        ('  return cue?{kind:"cue",text:cue}:followingClue(r);',
         '  return cue?{kind:"cue",text:cue}:followingClue(r)||pairsClue(r);'),
        ('const tag=!i?"旧版选区":!same?"选区文字有变":',
         'const tag=!i?"旧版选区":!same&&nearby?"选区空白不同":!same?"选区文字有变":'),
        (choices, choices + '\n  const nearby=nearbyPairs(row,info);'),
        (label, '      bracketLine(nearby,i)+' + label.lstrip()),
    ]).encode()
    if core(result) != core(data):
        raise ValueError("Reading a candidate changed the measured matcher")
    return result
