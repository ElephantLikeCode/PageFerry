"""Append a reversible, opt-in review sheet to the measured reader."""
import subprocess

from build_offline import ROOT, digest
from folio_counters import core, replace_once
from folio_reports import web

BASE = "79087b8d06d49decc006bad542e6672dfaef4571aabea603a1ac29659ea34c5c"
SAMPLE = "1697c64badaceeb0b47b537312322471ef406f78d79c659c84cf1f87131a1b6f"


def extend(page):
    if digest(page) != BASE:
        raise ValueError("Verify the interrupted-reply reader before attaching the review sheet")
    samples = subprocess.check_output(["node", "tools/folio-chapter-sample.mjs"], cwd=ROOT)
    if digest(samples) != SAMPLE:
        raise ValueError("Verify the three letters before using this sample")
    script = 'const CHAPTER_FILES=' + samples.decode("ascii") + ';\n'
    script += web("folio-chapter-desk.js") + "\n"
    entry = 'function originHint(row){'
    css = '</style>\n<script type="module">'
    tide = '["tideExample","潮位校样","批注写着 12 厘米。新版哪一处改成了 18 厘米？"]'
    route = 'else if(id==="tideExample")void tideExample(true);'
    slot = '<div id="slipLaunch" hidden></div><div id="indexRows">'
    index = '    showCutDesk(catalog,current);'
    result = replace_once(page.decode(), [
        (entry, script + entry),
        (css, web("folio-chapter-desk.css") + css),
        (tide, tide + ',\n    ["chapterExample","港湾来信","同一句话上的两条笔记，怎样各自回到原来的章节？"]'),
        (route, route + '\n      else if(id==="chapterExample")void chapterExample(true);'),
        (slot, '<div id="chapterInvite" hidden></div>' + slot),
        (index, index + '\n    inviteChapters(current);'),
    ]).encode()
    if core(result) != core(page):
        raise ValueError("The optional review table changed the automatic pipeline")
    return result
