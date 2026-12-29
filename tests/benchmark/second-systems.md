# Export controls for the second reader collection

One vote per original native object within each condition. Papers, readers
and conditions are not independent. Real annotations, simulated document
changes. The scope never includes private folders. All copies stay local.
No inference about edits or semantic drift. No user time estimates.

Use every document with valid objects, including single-mark papers.
Preserve failures, empty outputs, unreadable outputs, unmatched attributes
and erroneous placements on repeated pages as separate outcomes. No
privileged map or look at e.g. title metadata during submission. Duplicate
and removed pages have no single correct destination. Pair each generated
page to the paper via its recorded construction. A shifted/rotated or
otherwise unsuitable source may have no inset test. On pages where glyph
order changes, the text comparison is disabled, geometry still applies.

Primary exports
* PageFerry 0.9.8 and 0.9.9. Same automatic decision as QA align. Include a
  second file selecting first writable suggestions, including sheet groups.
  An extra test-only entry point invokes the frozen comparison and writing
  functions. Hash the executable and the addition separately. No changes
  to matching, rendering or export logic.
* Gamma 0.5.7. Use a fresh local copy for a real default PDF and the existing
  all-suggestions review. Do not label unflagged native notes by matching
  their bodies; duplicates and blanks are common. Keep flags in aggregate.
* Cloner 1.2.2 auto with content alignment, and auto without that option.
  Verify the isolated child uses PyMuPDF 1.26.7 for both.
* maforn PDF annotations transfer, original command line defaults.
* Unique identical page: compare stripped page dimensions, content and
  raster at 144 dpi with at least 40 normalized text characters and require
  a unique mapping on each side. Copy supported objects as in the first
  reader study. No registration file is provided to the baseline.

Evaluate the files with the same max-cardinality correspondence as the
earlier work. Require kind, page, message, author and reply relationships.
Geometry must agree within 0.08 pt or text markup must cover the exact
nonempty verified glyph range. On scaled pages transform geometry using
the actual paper size and verified 7/8 matrix. Additional scores omit
author, then both author and comment. Count exact appearance only where
comparing the same scale and an explicit original appearance is available.
Never call unmatched identity a proven wrong location. Also count
output objects physically on an intentionally repeated target. Record
whether the unannotated output retains page count, page boxes, graphics
and text. Never export or share native PDF files with results.

The input factory had three failed visual checks on two papers in the
cover and mixed controls. The first receipts remain in targets.json.
Before tool evaluation, preserve the source document catalog and use
separate full-page nodes for the repeated pages in just these cases.
Verify unchanged text, page geometry and page drawing commands, plus
matching rendered pages at 0.68, 1 and 2 scale. See catalog-copy.json.
All tools see the same 75 targets. On two inset pages the raw glyph order
or positions could not be checked. Suppress the glyph alternative on those
pages and require geometry.
