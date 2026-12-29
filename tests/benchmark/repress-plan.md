# New titles for an independent check of raster page reconstruction

The earlier press and bindery cases, including their failed renders, have
been used to design improvements. They are development cases. Freeze
the final test code, documents, products and placements before generating
any outcomes on these additional titles. No re-selection or changing
thresholds. Do not publish article scans. Retain unresolved and empty books.
Use the Berlin State Library OCR-D-GT-VD-SBB commit, credits and both
license notices from the first scan study. Positions 41–52 of the same
seeded, SHA-ordered four-page series; reject any overlap of source titles
or source files with the first three studies. Highlights are the same
deterministic sample of PAGE XML line boxes as in the prior panels.

Five separate edits of the same pages. Do not total the independent marks
over edits. Use regular baseline RGB JPEG scans before the edit. Use all
selected marks even if an image is too large or the scale is deliberately
outside product limits.

* raster. Make a lossless colour print of the original page using MuPDF,
  at 96, 110, 123, 135, 144, 158 or 171 dpi in cyclic order across pages.
  Keep the paper dimensions. Do not mix up the order.
* pdfium. Do exactly the same at the same resolution with PDFium, without
  modifying smoothing settings. This is a different rendering engine.
* swap. Shuffle the pages, then render through MuPDF at two thirds of the
  horizontal image resolution, rounded to whole dpi. Do not correct the
  pixels or crop edges.
* overlay. Same order and print settings as raster. Add a small blue square
  in a blank margin after rendering. No annotation lies there. Count all
  old targets as positives. A method refusing whole-page changes loses
  coverage in this case even though the text is intact.
* mixed. Rotate roles by work number. Use the swap print settings. Mix
  one clear positive page, one removed page, a duplicated page where
  both the original and its printed counterpart exist, and one page with
  a part of each selected text line obscured. Only the first page has any
  safe automatic targets. Report writes to all other cases separately.

Keep both PageFerry builds, PDF Annotation Cloner in four configurations,
maforn, and local Gamma with ordinary guest settings. Use the same scan
readback, checking locations, comments, author, paint and background.
None receives a page hint. No OCR or text layer here. OCR comparisons
remain a separate panel, because that changes the visible inputs to the
algorithms. Keep job failures and missing output files in the denominators.
