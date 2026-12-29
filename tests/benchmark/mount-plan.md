# A. Handwriting on selected course slides

Candidate design used a separately made 480 x 340 botanical exercise.
No evaluated software may see the new lecture fixtures before the app
and evaluator manifests are frozen. Selection is in lecture_sample.md.
35 unmodified PDF files have been downloaded with the hashes recorded
in editions.json. Its SHA256 is
d9db759ef3ac9dc8937babf2f4537c4b9c730abe4d3c4cbfc485579f715de625.
We have seen page, object and glyph counts. We keep every selected page.

Take 4 slides per selected deck and copy into a clean four-page handout
with PyMuPDF, without original annotations, links, widgets or presentation
behaviour. This part concerns **only generated annotations**. Use each of
the 11 UJI writers once. In recording order, place a whole character per
mark, 31 per slide in a 6 x 6 grid, retaining all samples and pen lifts.
Assign three colours, three line widths, two opacity values, a fixed public
author and an ID. Write both documents and reopen to validate the inputs.
Use the very same annotated input in all six tests. No uploaded or local
student notes. No lecture content, ink or screenshots redistributed.

* stationary adds a cover to the original four pages. No change to marks.
* wider embeds the originals at unit scale on larger paper using a PDF
  Form XObject and asymmetric margins. Order 3, 1, 4, 2 after a title.
* scaled embeds as above at four scales (0.70, 0.85, 1.15, 1.25).
* direct places the pages with a graphics state matrix around the print
  stream instead of using a form. Same order, scales and margins as scaled.
* print uses the scaled geometry, rendered at 2 samples/point and embedded
  as a lossless RGB image. No text or shared PDF program is available.
  This is a legitimate use case. Retain it even if zero methods succeed.
* mixed, after the cover, contains one unchanged rescaled slide that should
  transfer, one true missing page, one page both as an exact copy and as a
  reduced duplicate with margins (do not guess), and one where an edit to
  the artwork or a replacement number makes it unsafe to transfer an entire
  page automatically. Rotate roles with the document index. The last two
  are a **caution policy**, not proof that every individual stroke would be
  semantically wrong. Report all three unsafe groups separately.

Automated results: two frozen PageFerry builds, Gamma default, PDF
Annotation Cloner same-page mode plus auto-match with
content-aware, page-box and exact coordinate strategies, maforn transfer, Zotero PDF Update and
MarginCarry as engines with direct import of ink paths, recommended and
first-choice positions separately. For clarity, also supply a privileged page
map to deterministic geometric baselines. A correct page number alone, a
scale by box fractions on that page, and an informed operator supplying
the exact scale and offset are position controls, not PDF exporters.
Map-only controls may abstain on traps using privileged knowledge.

Read back every generated file independently with MuPDF. Match by case
key in the comment. Measure page, number of strokes, number of samples,
order and every coordinate with tolerance .08 PDF point. Score PDF success
only with native Ink objects retaining note and author. Check the visible
overlay, width, colour/opacity, rectangle, and background separately.
Counts and evidence for unattributed output, failed or missing records,
and unexpected marks must be retained. Do not use whole-PDF scores for
position-only engines. Treat a task failure as neither a safe hold nor a
success. The task units are **11 decks with 44 source pages**, not 8,184
independent experiments. No tuning the app on this suite or the paired
edition suite after the initial run.
