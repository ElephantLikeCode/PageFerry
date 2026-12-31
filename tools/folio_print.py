"""Rebuild the two-reader check from source, without study inputs."""
from build_offline import ROOT, DIST, digest
from folio_counters import core, replace_once
from folio_reports import web
from folio_tokens import FINAL_READER as SOURCE, engine

MACHINE = "bcdddf434709e5b3ff64e8b3ec3ee157b39060e45cb890b15e88bf88722b34f3"
MEASURED = "5805df010be2737b6a44c7f689814e145b8f99bf219f45e9f6d164df89dbc0c4"
ALIGNMENT = "40176f1e90ec5d227dbef0edcf9b2ad195e60eeeccdce996778a23e63aa73ea8"


def insertions(page):
    from folio_previous import print_module
    module = print_module(ROOT, MACHINE)
    glyph = "async function carryLigatures(a,b,rows,signal){"
    draw = "  await carryLigatures(a,b,rows,signal);"
    heading = "// Whole heading lines are the only input to the review outline."
    suggestion = "  await offerWord(a,b,rows,signal);"
    choice = '\n    r.choices=[{to:y,exact:false,evidence:"wrap_location"}'
    plates = "const plateIndexes=new WeakMap();"
    titles = "    recordPlates(book,titles);"
    fallback = "  if(!change)return interveningPlates(a,x,k,b,y,l,old,fresh)"
    proof = "||await pairedToken(a,row,b,target)"
    token = "async function pairedToken(a,r,b,y){"
    return replace_once(page, [
        engine(page, module, MACHINE),
        (glyph, web("folio-ligature-edge.js") + "\n" + glyph),
        (draw, draw + "\n  await preserveLastGlyph(a,b,rows,signal);"),
        (heading, web("folio-whole-word.js") + heading),
        (suggestion, suggestion + "\n  await reviewWholeWords(a,b,rows,signal);"),
        ("    if(seen)continue;" + choice,
         "    if(seen||!await hasPrintableTarget(b,r,y))continue;" + choice),
        (plates, web("folio-bibliography.js") + plates),
        (titles, titles + "\n    indexRepeatedReviews(book,titles);"),
        (fallback + ";", fallback + "||repeatedReport(a,x,k,b,y,l,old,fresh);"),
        (proof, proof + "||await passageWord(a,row,b,target)"),
        (token, web("folio-word-passage.js") + token),
    ])


def guarded(data):
    source = ROOT / "qa/PageFerry-Chapters.html"
    old = source.read_bytes()
    if digest(old) != SOURCE or core(old) != core(data) or data.count(core(old)) != 1:
        raise ValueError("Unexpected input to the print comparison")
    measured = insertions(old.decode()).encode()
    if digest(measured) != MEASURED or digest(core(measured)) != ALIGNMENT:
        raise ValueError("The registered print matcher did not reproduce")
    public = data.replace(core(old), core(measured), 1)
    if b"window.testing" in public or core(public) != core(measured):
        raise ValueError("Unexpected public matcher or test hook")
    for path, content in [(source.with_name("PageFerry-Print.html"), measured),
                          (DIST / "PageFerry-Chapters.html", data)]:
        if path.is_symlink() or path.parent.is_symlink():
            raise ValueError("Unexpected symlink in reader path")
        path.write_bytes(content)
    return public
