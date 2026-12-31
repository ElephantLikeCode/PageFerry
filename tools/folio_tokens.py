"""Check a complete word on both pages, then reproduce the registered reader."""
from base64 import b64encode
import gzip
import re

from build_offline import ROOT, DIST, digest
from folio_counters import core, replace_once
from folio_reports import MEASURED as SOURCE, web

MACHINE = "e5a96c61d148157c8935e25acc0b57da2feeff94552d479acfbd5d5b6370e2f1"
MEASURED = "533e68b577abfc2966f96a735e7b4064b1fe09564119a5440688c7e66b647a89"
ALIGNMENT = "6a5b4ddc9a545d1d6c1cdef9bba2d5bbd4e269d6823dab141a8afcaff4d4826a"


def extend(page):
    module = (ROOT / "_build/js/release/build/bridge/folio/folio.js").read_bytes()
    if digest(module) != MACHINE:
        raise ValueError("Check the word comparison module")
    data = bytearray(gzip.compress(module, compresslevel=9, mtime=0))
    data[9] = 255
    if gzip.decompress(data) != module:
        raise ValueError("Unexpected compression result")
    previous, = re.findall(r'"folio":"[A-Za-z0-9+/=]+"', page)
    point = "// Whole heading lines are the only input to the review outline."
    instruction = "await supportedFigure(a,row,b,target,'break')"
    gate = "  guardReportedQuotes(a,b,rows);"
    return replace_once(page, [
        (previous, '"folio":"' + b64encode(data).decode("ascii") + '"'),
        (point, web("folio-words.js") + point),
        (instruction, instruction + "||await pairedToken(a,row,b,target)"),
        (gate, "  await offerWord(a,b,rows,signal);\n" + gate),
    ])


def guarded(data):
    source = ROOT / "qa/PageFerry-Reports.html"
    old = source.read_bytes()
    if digest(old) != SOURCE or core(data) != core(old) or data.count(core(old)) != 1:
        raise ValueError("Unexpected review comparison input")
    replay = extend(old.decode()).encode()
    if digest(replay) != MEASURED or digest(core(replay)) != ALIGNMENT:
        raise ValueError("The registered word reader did not reproduce")
    reader = data.replace(core(old), core(replay), 1)
    result = reader
    if b"window.testing" in result or core(result) != core(replay):
        raise ValueError("Unexpected change to the public matcher")
    for path, blob in [(source.with_name("PageFerry-Words.html"), replay),
                       (DIST / "PageFerry-Reports.html", data)]:
        if path.is_symlink() or path.parent.is_symlink():
            raise ValueError("Unexpected symlink in comparison path")
        path.write_bytes(blob)
    return result
