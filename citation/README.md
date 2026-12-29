# Check the context of a quotation

Import `"ElephantLikeCode/page_ferry/citation"` in `moon.pkg`.
An unchanged highlight can still need review when the neighbouring
number, unit or wording changes. For instance,
`@citation.number_caption("x 1%", "x 2%")` returns `1% → 2%`.

Use `cue_edit` for a structured cue and `cue_caption` for a short
reader-facing label. The functions do not convert units or decide
whether a statement is true. A date or an identifier can also contain
numbers.

For layout evidence, keep the raw printed text, normalized search
positions and glyph geometry together. Treat a missing or ambiguous
witness as a reason for review. A concordance contains excerpts from
the source material. Check it for confidential text before sharing.
