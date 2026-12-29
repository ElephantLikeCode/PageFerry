# Same scans with an independently generated OCR layer

Gamma's replacement job needs text on the new document. Document OCR
in Gamma is not available to the local anonymous account. This is not
a native run of Gamma's OCR command. Test external preprocessing as an
explicitly separate workflow for all competitors on the original 14 works.

Freeze the original 14 works and the original 70 pairs from scans. Retain
unchanged controls, inserted cover, shuffled pages, recompression and the
mixed test. Before running any of the tools, apply the same transformation
to both PDFs. Rasterize every unmarked page at 300 dpi (RGB). Obtain a
searchable layer with Tesseract in MuPDF using the same eng+fra+deu fast
models named by Gamma. The grayscale serialization path yielded zero words
on eight pilot scans and a synthetic positive, so use RGB, verified on the
positive and those eight pages. English, German and French include no
specific Fraktur tuning. Keep weak and unreadable recognition results.
Never correct OCR by hand. The book IDs, annotations, reference PAGE data,
punctuation and spelling have no role in deciding what text to include.
Reuse identical rasters only, keyed by SHA-256 with dimensions and model
settings. Use only the invisible text draw commands from the OCR output,
leaving the existing images, page boxes and annotations in place. Render
before and after and verify that no visible change occurred.

Apply the recorded scan placement comparison to Gamma, PageFerry 0.7.0,
Cloner auto page box, Cloner content aware, maforn and the simple same-page
baseline. Every input pair is identical across programs. Original location
and author/appearance rules remain. Report page accuracy and a second
generous bounding-box criterion for eligible placements (same page and
union bounding-box intersection over union of at least 0.50). This auxiliary
criterion cannot prove word equivalence. Track anything written on a
deleted, duplicated or concealed page separately; never score an abstention
as a correct relocation. Errors and missing outputs remain in the denominator.
Keep separate results for native raster input and external OCR. Do not pool
the five edits or the two input types. No tests use personal papers.
