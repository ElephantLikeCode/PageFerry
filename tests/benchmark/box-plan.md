FreeText migration trial. Comparative compatibility panel, not a score across tools.

The original input is each of five upstream public regression files with FreeText
as listed in originals.json. Keep all eleven text boxes, including empty content
and missing appearances. No rewriting the old files. New pages are imported with
annotations, links, and widgets excluded. Check every unannotated background.
Report all subsets separately. Readers see no correspondence table from either
the input streams or tool arguments. Hold inputs, QA versions, command adapters,
membership, and scoring code fixed when recording the first output.

Two generated old files exercise different code paths. One 20-page book has 15
simple text boxes per page from a single PDF writer. A two-page lesson has 15
bilingual annotations. These are workload checks, not independent new writers or
a sample of human preferences. Their rates do not get combined with the public
files. Each file is processed independently under four conditions.

1 Same content and page order with annotation dictionaries removed.
2 Extra first page and reverse order. No other change.
3 Extra first page, reverse order and two exact copies of every surviving page.
4 Replace all pages with an unrelated page without any of the source drawings.

Conditions 1 and 2 have a page-level identity. For comparison use page, subtype,
all four rectangle coordinates within 0.01 PDF point, full content and author
(line endings normalized) and a one-to-one match. Also report rectangles alone
and identical isolated annotation image, including alpha at 144 dpi, where the
source actually has an AP. Test whole-page background at 1x and count surplus
output. Substituted type or a changed rectangle is not exact. Check image-only
coincidence separately from metadata. Unknown and unavailable are distinct from
correct. Cases 3 and 4 have no authorized automatic destination, even when the
first of identical pages would happen to look right. Count writes in these sets,
not the number of people who might be wrong after doing their own review.

Only defaults count as automatic. Show choosing all offered first positions
separately when possible, not as actual review. Zotero-style plugin proposals are
source-rectangle adapters only. Compare top positions separately from exact or
recommended results and do not assume a proposed rectangle creates a PDF. Keep
unsupported tools separate. Failures never earn a successful refusal. Report
all source, document, case, guard, reader, and version identifiers as digests
and upstream URLs, without copied public PDFs, human text, or private data.
