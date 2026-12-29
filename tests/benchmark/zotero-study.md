# Optional Zotero fields

The public source of the module and all asset paths are pinned. The worker reads and
writes in a local Node process, with an empty existing annotation list, transfer=false,
without a Zotero account or user library. The module is not inside PageFerry. Do not
present this as a test of a particular desktop release.

Use all 20 fixture PDFs from the document-worker annotation unit tests (1.pdf
and 2.pdf) and the full set of PDFs in the desktop app's test directory at the
recorded versions. All four nonempty files are evaluated with one cover inserted.
The target has no annotations. There are 17 pre-existing marks. The worker recognizes
14 of these in their source PDFs. Two strikeouts and a rectangle lacking a Zotero
identity are outside that reader's import set. A public fixture need not represent
a typical reader or an independent study participant.

Independently make one new 12-page source with 96 annotations using Zotero's
writeAnnotations. The old 3-page development sample, all prior outputs and the
author field bug that motivated this test are excluded from the scores. Grade each
target separately. The inserted cover is primary. Reverse and inset test geometry.
The evidence set has four pages present once, four twice and four removed. Treat
all duplicates as unresolved, including the first occurrence. Dual reuses the same
marks with intentionally different PDF and Zotero authors, absent or blank Zotero
authors and unusual tags. Do not pool these replays as independent annotations.
Do not count an optional field an automatic user consent.

Read exported files twice. Count PDF positions by subtype, target page and native
geometry in points. Count import positions independently in the document worker.
For markup, compare normalized rectangle edges from quads. For note icons use
centres. For ink compare the flattened path, including each sample. For area notes
and text boxes compare bounds. Use a maximum 2.5 pt coordinate deviation. For
notes also allow a top-left match within 2.5 pt, because the on-screen icon does
not scale between readers. Accept a match only when unambiguous in both directions.
Everything else is recorded as unpaired, not necessarily a semantic error. Count
marks on duplicated pages separately. A target that already contains an annotation
is outside this test. Count all command failures and empty results.

Check /T and /Contents exactly after PDF decoding. For import, compare author,
tag sequence, comment, and any selected quote recovered in both files. Expected
author is the old /Zotero:AuthorName (including explicit blanks); only when it is
absent use /T. Report nonempty author and nonempty tag retention in addition to
complete slots. Record ID and color separately so they do not inflate the primary
test. A complete import requires type, page, geometry, author, tags, comment,
and recovered quote when available in the source. Never infer visual identity.
Keep exact PDF page render equality, with and without markup, separate.

Use the frozen Reader as a prior reference and both branches of the same new app,
default and explicitly enabled, on identical input. Choose only the rows allowed by
the production readyRows rule and verify the exported PDF. Use Gamma's default
export, a local guest via loopback, Cloner with both automatic settings (PyMuPDF
1.26.7 for the child only), maforn, and a single-page exact fingerprint copier.
The fingerprint strategy is an experiment-only comparator; do not use its raw
object copying on arbitrary untrusted documents. No human assistance. No failures
replaced, no cloud, no page hints. Time and file size are not a score. Store only
counts and hashes in the public archive, not the original marks, identities or text.
