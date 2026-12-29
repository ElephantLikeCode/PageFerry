# Second OCR-D sample

Freeze the next 16 four-page titles in the order fixed by scan_fetch.order.
No title, image or PDF from the initial 14 works may occur here. No replacement
on failure. Use the existing line-box sampling formula without looking at hits.
The PDF placement annotations are controlled examples, not real marginalia.

Separate copy conditions, always on the same old pages. In all four the
source images are JPEG at four cyclic quality settings, with at most eight
test highlights per sheet. Preserve the actual dimensions and full color.
Do not compare catalog IDs or reuse annotations as page matching hints.
Report results for each condition separately, without pooling these repeats.

* retouch: one shuffled copy of every page, re-encoded with a different
  lower RGB JPEG quality (50-92), standard 4:2:0. Position is known.
* flatten: shuffle and losslessly store the decoded page as a PNG image
  in the new PDF. This deliberately uses a different encoding program.
* resample: reduce each image to 3/4 resolution with Lanczos, then encode
  in JPEG at the same new qualities. Leave the PDF page boxes and page
  order unchanged. Position is known, but the raster transform changed.
* concern: keep one page compressed, remove a second, include one original
  plus a recompressed copy of a third, and erase a short vertical area of
  ink inside each selected line of the last page before encoding. The
  correct response for the latter three categories is no automatic write.
  Preserve one page per role and cycle roles between titles.

The test group is chosen before running these inputs through PageFerry
or the other tools. The PageFerry code was developed using other examples
from this collection. This is a separate series, not independent evidence
on the frequency of these transformations in real academic publications.
Register apps, scripts, inputs and target rectangles before scoring. Test
PageFerry 0.6.6 and the candidate, the same four Cloner settings, maforn,
and local Gamma default on every case. Preserve failures and double writes.
No labels are available to the tested software. Read each resulting PDF
and compare output page, original vertices (0.1 pt), readable ID, author,
visible mark and unannotated page. Record unmatched extras separately.
