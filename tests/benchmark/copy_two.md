# Additional text-only audit of a real paper revision

Keep the original 67-item reference for the revised paper, with all 207 marks
and its 140 unresolved items. The follow-up examines every text markup in
every real native *different edition* job in the public reading archive.
The selection is already known to include just one such pair, and its
initial scores are already known. This is a secondary sensitivity check,
not a new hold-out or a change to the original decision rule.

Do not read an output to construct the reference. Extract the printed
characters twice, using MuPDF line coordinates and PDFium character boxes.
Recover each mark independently from the character centres inside its
quads. Keep non-whitespace positions and case, applying the same Unicode
normalization as the main table. Preserve punctuation and line-end hyphens.
Reject a noncontiguous selection and any disagreement about its text. Require
that the same contiguous string appears exactly once in each edition under
each extractor, including the *whole* selected range. For a short quotation
use 32 extra characters on either side. For a long quotation permit shorter
contexts, but require at least 64 continuous characters in total and 8
on either side. Check agreement on page and physical location to within 3 pt.
An alternative, exploratory check accepts a unique quotation of at least
32 characters absent support from the surrounding text. Never claim this
last category establishes intent. Ink without a text range stays unscored.

Apply each such reference symmetrically to every original method, including
those that return no result. Score the largest one-to-one assignment with
both sets of glyph centres, page, type, text and author preserved. Also
repeat without text and author, explicitly marked as location only. Show
agreements separately for those covered by the original strict reference
and those without one. Count all unresolved outputs separately, never assert
that they are correct or incorrect. Do not add these rows to other scores.
Keep all excerpts, identifying fields, document names and coordinates local.
