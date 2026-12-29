# Dimensioned drawing sheets, a separate cross-editor stress test

Use all 53 actual drawing sheets (2–54, exclude only the index) in the
planex2d CAD exercises, Sebastian Hirnschall, 2026, CC BY-NC-SA 4.0.
https://planex2d.org/docs/_static/exercises/planex2d-exercises.pdf
SHA256 8408f858f840f2c30131c128a10cf5b1ffa9968e7e069cd2bf21d7a266469611.
Private, local evaluation only. Never ship these PDF bytes, modified
drawings, excerpts, previews, binary dependencies or source filenames.
Only the attribution, aggregate observations, synthetic mark generator,
input/output digests and numeric checks are made available.

The backgrounds are real and the edits, marks and page maps are simulated.
Use physical order, batches of 9 (the last 8). Batch 1 is for diagnosis.
The 44 other sheets are reserved until the main candidate's source and
tests are frozen. The reader never sees a reference label or page map.
A preliminary 2-page synthetic probe, not scored, showed that SuniPDF
rejects foreign shape records on that example. Include an entire arm
that lets it work with material produced by its own editor.

Two independent input families on the same sheets, no pooled rate.
1. Conventional: 12 synthetic annotations per sheet made with PyMuPDF.
Square, ellipse, line, open arrow, polygon and polyline; twice per sheet.
Keep generated appearances on the first six, remove on the other six.
Every mark carries an author. Half carry comments, varied by page and type.
2. Native: 4 annotations (square, ellipse, line and arrow) via the official
isolated SuniPDF 0.94.0 annotate CLI. Keep its own identifiers and styles.
Do not manufacture missing metadata, patch compatibility or edit the
annotations. Record if generating a native input fails. PDF bytes are
locked per round; generated marks may use new IDs or times on other runs.

One old copy for each of 12 books. Five separate targets per book.
* same: unchanged sheet order and size.
* reverse: added cover and reversed sheets.
* inset: cover plus reverse, every sheet embedded intact in a larger margin.
  Uniform factors cycle 0.75, 0.9, 1.1, 1.25. Vary X and Y separately.
* quarter: cover plus reverse and 90 degrees clockwise rotation of page view.
* mixed: cover plus reverse; cycle keep, drop, two indistinguishable
  copies, changed drawing (extra conflicting outline) across all sheets.
  The safe action on the last three under this protocol is to defer.
  A write on the changed sheet is reported as a risk, not necessarily an
  incorrect intent. Neither variant nor its controls is an independent file.

Compare PageFerry 0.9.1 before changes, a frozen new candidate, Gamma,
PDF Annotation Cloner (page index, automatic page, and automatic+box),
maforn and an exact clean-body hash baseline. Separately, for supported
shapes, offer SuniPDF the correct page pairs, two exact anchors when
needed, and select every eligible shape. Supply only positive pairs to
manual baselines. Also measure a privileged Cloner range map. Do not
give these two workflows credit for rejecting the withheld hazards or
finding pages. Count eligibility, selected pairs and outputs separately.
Report default decisions. No guided export, fallback or retry replaces
a failed attempt. Keep proof the target body survives and count failures.

Independently reopen the actual files. Require type, arrow subtype and
page. Use expected points including rotation and offset within 0.5 pt.
For circles and rectangles report both the PDF envelope and a visible
shape check, since some editors pad Rect differently. Require one-to-one
matches, never match by the synthetic tag alone. Separately score comments,
author, width, colour, rendered shapes and risky placements. Include
wrong duplicate geometry, abstentions and unmatched outputs. Show results
per condition and per mark family. Count any new unmatched mark even if
all ground-truth marks already have partners. Reuse the pre-existing
test runner but do not publish PDF files or titles.
