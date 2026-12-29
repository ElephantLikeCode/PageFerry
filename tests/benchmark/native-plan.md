# Public PDF annotations in their original types

This supplemental task is about fidelity on a stable physical page.
It does not measure semantic relocation, default safety when words change,
or the number of minutes a reader will spend. Test every distinct public
referee supplement from the 22-page list that has any annotation object
returned by PyMuPDF (`page.annots()`). Count all objects, even if no
application supports them. The 735 highlighted or marked-up ranges overlap
the publication and ambiguity experiments. Do not pool them.

Replace titles and contents with neutral IDs, and remove rich-text bodies
before giving files to any tool. Keep mark types, raw quadrilaterals,
rectangles and relation edges. Of 71 /IRT links, 51 declare /RT /Group, and 20 are
actual replies. Do not treat a grouped strikeout as an ordinary reply. Validate those features on reopening. The
copies are for local metrics only. They are not redacted publications.
Do not distribute them. Keep the target free of annotation objects,
links and widgets. Use identical page content and page boxes, and
prepend one new cover. Compare in this order.

1. Automatic output. Require neutral content and author, original subtype,
   correct page and position (vertices or unmodified /Rect coordinates,
   tolerance 0.08 points per coordinate) for each root. A grouped component must keep all those features, point
   at its original parent token and retain /Group. A true reply must
   keep its original parent token and subtype and be on the correct
   page. Report reply placement separately because reply rectangles
   may be generated beside a parent. Check original versus written notes,
   missing and extra objects, and style separately. Compare the number,
   boxes and text of pages in every file. Check a rendered thumbnail
   with annotations turned off for every page to identify changes to
   non-annotation content. No requirements on the creation of popup
   windows, internal object numbers, dates, or pixel-perfect annotation
   appearance. Existing visual appearance streams can include details
   that are not validated here.
2. A positive control for a tool that accepts a supplied range map.
   Give PDF Annotation Cloner the exact page correspondence. Report
   separately, never characterize it as automatic page discovery.
   PageFerry may use the same information where the UI accepts it.
3. One independent stress control with page deletions, duplicate copies
   and an inserted cover. A unique surviving page has one target. For
   zero or two surviving copies, count any attempted placement and
   do not award automatic location credit. Never provide a hidden
   correspondence to the automatic tools. Use the same order seed as
   the reader-selection task where it overlaps. Keep separate columns
   for ambiguous placements on a valid copy and other placements.

Report errors, timeouts and unsupported modes explicitly. Only tested
PDF writers are included. Text-only matchers and exported coordinates
belong in the text study. No source text, comments or locally constructed
PDFs in the portable evidence package. Future experimental variants
must be identified as exploratory, and must not replace the locked 0.5.8
release in any table.
