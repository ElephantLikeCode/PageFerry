"""Rebuild a measured reader for complete hyphens and verified margins."""

from build_offline import ROOT
from folio_counters import core, replace_once
from folio_line import add_layer, MEASURED as SOURCE
from folio_reports import web
from folio_tokens import engine

MACHINE = "0ee08d29eaa4555e2805298711db4b99c7caf2c9a54d37886ef3666ac8f31d2a"
MEASURED = "24caf5b7e903950a34ad94a075a654efb808643299e2991c0d654c966c63c1c3"


def additions(page, module, proof):
    marker = "const passageBooks=new WeakMap();"
    use = "await confirmedNumberAboveText(a,row,b,target,row.changedHeading);"
    plain = "||await passageWord(a,row,b,target)"
    dash = "||await supportedFigure(a,row,b,target,'compound')"
    checked = "  guardReportedQuotes(a,b,rows);"
    return replace_once(page, [
        engine(page, module, MACHINE),
        (marker, proof.rstrip() + "\n" + marker),
        (use, use[:-1] + "||\n           await stampedArticle(a,row,b,target,row.changedHeading);"),
        (plain, plain + "||await stablePair(a,row,b,target,false)"),
        (dash, dash + "||await stablePair(a,row,b,target,true)"),
        (checked, checked + "\n  await keepTwoLines(a,b,rows,signal);"),
    ])


def guarded(data):
    module = (ROOT / "_build/js/release/build/bridge/folio/folio.js").read_bytes()
    hints = web("folio-furniture.js")

    def extend(page):
        return additions(page, module, hints)

    result = add_layer(data, "PageFerry-Line.html", SOURCE, MEASURED, extend,
                       "PageFerry-Margins.html")
    # The explanatory text is not sent to or executed by the matcher.
    before = "function captionProof(row){"
    public = replace_once(result.decode(), [
        (before, web("folio-margin-notes.js") + before +
         "\n  const extra=printedMarginNote(row);if(extra)return extra;"),
    ]).encode()
    if core(public) != core(result):
        raise ValueError("Unexpected change to the measured margins reader")
    return public
