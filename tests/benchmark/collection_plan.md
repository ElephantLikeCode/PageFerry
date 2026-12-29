# Five reading archives | additional compatibility test

Use exactly the immutable sample in reading-collection.md and selection.json
(f7d879171c9b487d172d372e9cc7f3b53adc5e1394cb047a19fcbf1ced77148c).
No substitutions. First 3 *selected* PDF indices of each repository are
inspection data. Remaining files form a separate set. Group by source,
not by note count. They are neither random readers nor independent draws.
Test the archived PageFerry 0.8.8 and report its results before any
new strategy. No new build may use these latter cases as a development
set without disclosing reuse. Check the posted collection and the
paired-edition study for same-paper overlaps, exact byte overlaps and
within-collection repetitions of deducible identifiers. Files without
a reference stay in screening totals.

A. Actual native notes (four files, not the entire set)
Use each *unmodified* annotated original against:
* stationary, every page copied 1:1 without annotations or links,
* cover, as above preceded by a blank cover,
* reverse, same cover, pages in reverse order,
* mixed, same cover, original marked pages in order numbered 0.. from
  first marked page; keep, remove, or repeat twice by ordinal modulo 3.
  Use independent page objects. Keep other pages. Reverse the final block.
* paper, cited arXiv edition if available, and
* new, differently hashed latest edition where available. No target with
  existing native notes in this test. Exclude neither empty outputs nor
  failures. Verify body and annotation state before and after transfer.

Use the same inputs for PageFerry 0.8.8, 0.8.3, 0.5.8 (automatic direct PDF),
Gamma direct PDF, PDF Annotation Cloner content_aware, page_box and exact
(auto page match), same page number, and maforn transfer. Extra: separately
score all suggested PDF output of PageFerry, Cloner with a true range map
on positive controls only, and a coordinate-based lift using a privileged
true page map on controls. No method is given the truth for the main
test. The remaining engines are locators only, unable to return this
mixed native PDF. Already compared separately for text locators and for
handwritten notes. Do not convert engine predictions to invented notes.

For all controls verify annotation-free background. Require same page,
kind, reply structure, vertices/order or rectangle (tolerance 0.08pt).
Give separate values when ignoring or retaining the exact author and body
fields. Additional lenient text criterion accepts an identical nonempty
glyph selection at a different geometry on the correct page; same
kind/author/body. Score maximum-weight one-to-one correspondences,
never assume that annotation IDs or output order stay unchanged.
Also count all outputs, duplicate-target writes, writes that could not
be reconciled, missing cases and failures. A write to either copy in
mixed counts as unsafe, even if the page pixels and anchor are perfect.
No inference about the intent of the real author.

On cited documents and actual later versions use only unique page matches
with equal page boxes, text and rendered background in both documents for
coordinate truth. Also provide a separate conservative local-quote check
for text marks on unequal pages: at least 12 nonblank characters, same
literal selection after NFKC/whitespace, contiguous and uniquely located
in each *whole* document, with up to 24 characters around both ends,
at least 16 context characters. Require equal exact glyph sets after
readback. If not checked, report as unknown. Outputs not paired to a
truth here are unverified, not all mistakes.

B. Remaining files (46, not evidence of either handwriting or absence)
Compare all unannotated copies with a uniquely identified paper reference
and distinct current edition, when available. Report each source separately.
Use unchanged published byte streams and the same operator-level proxy,
body test and independent 144 dpi measurement as paper-ink-plan.md.
Unknown forms and bitmap scans remain unknown; do not turn them into
correct abstentions. Forced confirm all page previews is not automatic.
Record other direct exporters on the reference edition without fabricating
highlights from screenshots; score real outputs only and distinguish
unsupported cases. Retain failed or unreachable samples. No visible-ink
claims based solely on an empty /Annots array. No excerpt, note text,
author field, object coordinates or PDF itself in the public export.
