## Reading copies with no live PDF annotations

This is a separate registered feasibility experiment. Reading copies are
highly clustered. One folder corresponds to one collection rather than a
random reader for each file. Keep the first 4 of each of 2 collections as
design data, the other 12 of each as validation. Some references may not
match a revision exactly. No redownload to replace an unsuccessful result.
Do not add failures, reader counts or recovered stamps to native recall.

Record the exact two HTML digests in advance. Enter through the opt-in
mechanism for the new reader without running the ordinary migration. The
test adapter requests *all* proposals and saves the result. This is a
forced choice for testing. The real UI starts with zero chosen pages and
checks them one by one. Count failed read-backs, no-result documents, lost
or changed page references, missing downloads and unexpected proposals.
Nothing here counts as an automatic or editable annotation. Keep unchanged
and ambiguous papers in the same ledger.

### Reference

A reference detector independent of the web app uses pypdf operators and
MuPDF streams. Its denominator is a structural proxy, not a human count of
handwriting. Consider a suffix in clipped vector paths containing curves or
in additional image calls named FXX. Record all 32 sources, including those
with no such group. Report any output outside this proxy separately. Only
assess paintings from the paper's own source, no outside source for notes.
Do not include an author's PDF, coordinates or writing in the public data.

For the cited-file pair, look up a single owner in each direction by at
least 60 unique nine-grams, minimum intersection 67% of the longer set.
Estimate paper translation using unique adjacent word triplets. Render
the old page with/without the suffix, the destination and its exported
page at 144 dpi using MuPDF. Ignore differences in trim up to 3 pixels.
For strict A require the same sorted reading-order NFKC alphanumerics,
at least 98% consistent anchors (<0.35 pt per component), raw RGB
background absolute error <=0.65 levels out of 255, <=0.5% of pixels with
any channel error >32 and <=3 levels mean error below visible paint.
Other pages stay in B even when the proposed mark seems to be aligned.

A pixel is changed when at least one channel differs by >=12 levels. Count
paint only from 25 changed pixels. Separately report a pixel baseline
that subtracts the aligned, clean reference page and therefore has access
to the same-page pairing. This is a location mask, not a PDF exporter.
Report strict IoU and precision/recall in both directions with one pixel
(0.5 pt) tolerance. A shape pass requires >=94% in each direction. For the
stricter fidelity pass also require relative L1 error in the RGB change
<=0.14. Count fidelity failures without silently increasing tolerances.
A candidate is unverified, not proved wrong, if no reliable reference
exists. A match tests visible appearance, never a person's intent.

### Derived diagnostic, scored separately

For each usable non-native reading copy with structural paint, additional
controls come from its own unaltered source. Remove the proxy suffix from
all its carrier pages in memory, add a cover and reverse the page order.
Use the same selection for negative controls. For the nth carrier, starting
at zero, cycle among two copies of the page with independent page objects,
deletion, adding a numeric label and adding a pre-existing reader comment.
Offset the cycle by the source index. There is no authorized target for the
affected mark in any negative control. Do not score these as revised
readings. Keep all structural counts even if there is no usable text or
the control exceeds 300 pages or 108 MiB, which are limits of the app.
Only positive controls with sufficient paint are candidates for the
pixel checks. Do not assume a fixed fraction of the unobserved handwriting
was restored.

Use intact applications or their local engines on publicly available,
hash-pinned sources only. Run the first eight source pairs through the
ordinary PDF transfer paths separately. These have no live records, so
a zero output or incompatible file is a statement about input support,
never a comparison of accuracy on native marks. Keep the normal
head-to-head comparisons on live annotations elsewhere.

The design documents showed a rendering difference even with stamps hidden.
Pre-register two diagnostics, without changing the full-page primary score.
On the union of source and target paint masks, also report the same 0.14
relative error threshold and the mean change error in RGB levels. For a
structural preservation claim compare original page contents and boxes,
prior annotation objects on modified pages and annotation lists. Remove
the new stamps on a second copy, reopen it in MuPDF and require exact
RGB equality of each restored page. Report maximum channel difference
with the original when just hiding annotations in the stamped PDF.
