# Locate an excerpt in revised plain text

Import `"ElephantLikeCode/page_ferry/plaintext"` in `moon.pkg`.
Call `@plaintext.compare(before, after, quote)` with one original string
per physical page. A phrase can move across pages while a number next
to it changes. Inspect the candidate text and its context separately.

For several selections, create one `Document` per edition. Use
`select` on the old document, `inspect` against the new one and
`slice` to read the original spans. A prefix, suffix or page can
distinguish repeated mentions. An ambiguous source and a destination
with no candidates have different outcomes.

Page indices start at zero. Ranges use half-open UTF-16 offsets on
the supplied strings. Check the continuation before displaying a
selection that crosses a page break. PDF decoding belongs to the caller.
