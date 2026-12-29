# Python manuals, frozen diagnostic after the short-quote trials

Take every PDF basename shared by Python 3.11.0 and the 3.12 A4 PDF
archives. Use the actual downloaded bytes, not the currently published
HTML source. Complete PDFs up to 300 pages. For either book over that
limit use the same 30 first, 30 middle and 30 last physical pages of
both editions (middle begins at floor(n/2)-15). No inference about
whole-book memory or successful export at 2,000 pages. Remove non-text
objects such as existing PDF annotations, widgets and links when
constructing these paired test copies. Preserve all printed page content.
Do not redistribute.

Choose the source marks *before checking the other edition*. Use a seeded
reservoir of eligible rendered, non-whitespace glyphs. Six trials per type
per book where possible. Use five types, one alphabetical character, one
digit, contiguous 2-3 or 4-8 glyph identifiers, and 10-20 glyph phrases.
Allow overlapping context but not overlapping marks. No preference for
frequent or uncommon tokens. Do not replace a draw if no reliable counter-
part exists. Check original highlight rectangles against the source glyph
centres and require the same selected glyphs after reopening.

Independent oracle. Find the exact same target glyph text with any
of the following surrounding evidence across the WHOLE input pair,
after compact normalization. A 36-glyph extension before the mark,
a 36-glyph extension after it, or 18 on both sides. Use extensions that
give *one* recoverable location in the source AND one in the destination.
Agreement of all available unique context links required. Do not need
both sides unchanged. Report single-sided evidence separately, including
edition line-breaks, code or labels. No edits inferred when no witness
survives. Keep the counts and reasons for exclusions. Exclude targets
with unrecoverable boxes, duplicate reference destinations or ambiguous
glyph boundaries. Do not fill gaps. Separate empty, byte-identical and
failed inputs. Preserve coverage across whole input and document-paired
comparison, using the same strict and relaxed criteria and tools as the
other arms.

The selection oracle intentionally favours places with unchanged context.
It does not represent all comments. For an independent stress check,
reuse ALL sampled source marks before target exclusions in separate
controlled copies of the original. Choose per page (fixed seed by book
and old page, no tool data) a kept, duplicated or removed page with
equal prior probabilities. Shuffle every retained page and insert a
blank cover. Correspondence is known by construction, even for tiny
identifiers. Report the two ambiguous categories separately. Keep and
evaluate both arms even with poor results. No adjustment on this series.
Only evaluate after locking the candidate.
