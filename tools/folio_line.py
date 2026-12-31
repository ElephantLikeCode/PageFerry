"""Guard the last run of a single highlight with its actual source rectangle."""
import re

from build_offline import ROOT, digest
from folio_counters import core, replace_once
from folio_print import MEASURED as PREVIOUS
from folio_reports import web

BASE = "e03ef2533e6ae8275348178dbc9f14aeee19cd51c054ff2158928064979e2795"
MODULE = "b7fc16bd3156bf6b105e9972b82ddb74a686f45abf22ab87051fba522bb6fd3a"
MEASURED = "05dd70732646dab12bea2d9906bc16f4fab7a7f640e88895e5d8896bbac76c25"


def single_export(path, expected, export):
    compiled = (ROOT / "_build/js/release/build/bridge" / path).read_bytes()
    if digest(compiled) != expected:
        raise ValueError(f"Recheck the MoonBit bridge for {export}")
    body, tail = compiled.decode("utf-8").rstrip().rsplit("\nexport ", 1)
    symbol = re.fullmatch(r"{ ([A-Za-z0-9_$]+) as " + re.escape(export) + " }", tail)
    if not symbol or "</script" in body.lower():
        raise ValueError(f"Unexpected export in {path}")
    return "const " + export + "=(()=>{\n" + body + "\nreturn " + symbol[1] + ";\n})();\n"


def additions(page):
    bridge = single_export("line/line.js", MODULE, "sharedLine")
    draw = "  await preserveLastGlyph(a,b,rows,signal);"
    function = "async function preserveLastGlyph(a,b,rows,signal){"
    return replace_once(page, [
        (function, bridge + web("folio-kept-run.js").rstrip() + "\n" + function),
        (draw, draw + "\n  await retainSharedLine(a,b,rows,signal);"),
    ])


def add_layer(data, source, previous, expected, transform, output):
    """Build the replay first. Use that very same code in the interactive copy."""
    folder = ROOT / "qa"
    if folder.is_symlink():
        raise ValueError("Unexpected QA directory")
    old = (folder / source).read_bytes()
    if digest(old) != previous or core(old) != core(data) or data.count(core(old)) != 1:
        raise ValueError(f"Unexpected input in {source}")
    measured = transform(old.decode("utf-8")).encode("utf-8")
    if digest(measured) != expected:
        raise ValueError(f"Could not reproduce {output}")
    public = data.replace(core(old), core(measured), 1)
    if b"window.testing" in public or core(public) != core(measured):
        raise ValueError("Unexpected testing hook or a different matching program")
    dest = folder / output
    if dest.is_symlink():
        raise ValueError("Unexpected QA file")
    dest.write_bytes(measured)
    return public


def guarded(data):
    if digest(data) != BASE:
        raise ValueError("Unexpected input to the shared line check")
    return add_layer(data, "PageFerry-Print.html", PREVIOUS, MEASURED, additions,
                     "PageFerry-Line.html")
