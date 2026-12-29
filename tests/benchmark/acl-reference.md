# Proceedings reference generation

The program builds the reference file before any transfer is run. Use
the outcome of the fixed selection and all eligible versions. Count and
publish unavailable, active, encrypted, empty, or failed inputs. Keep
the author PDF files and rendered content in local storage only.

Simulate five selections on each of up to twelve evenly spaced pages
of v1, including first and last. Use a stable hash order (article ID,
page ordinal, type, printed line). Per page attempt one 3-8 character
snippet, one 14-29 range, one complete line (31-110 glyphs), one pair of
consecutive lines of prose, and one extra pair across an old line-final
hyphen. Require visible horizontal text, unambiguous axis-aligned boxes
and exact readback of source glyph centers. Selections cannot overlap.
Keep attempted and skipped counts. Fourth/fifth ranges are designed to
test reflow and are not a prevalence estimate of actual user choices.

Main reference uses each end glyph and a unique exact normalized window
with 32 non-space characters on both sides. Normalize using the prior
gold.py only. Keep normalized same text separate from the further test
which also permits joining at line-final hyphens. Dropping hyphens is not
evidence of semantic equivalence. A success requires a glyph-by-glyph
match after reopening the new PDF. Discard no observed item because of
method failure or absence of a known reference.

Additional edit diagnostic with no automatic acceptance target. Look
for localized text changes bracketed by two unique 64-character matches
on both sides in both books. Select at most four per paper by neutral
hash order without overlap with existing marks. Windows include 20
unchanged characters on each side of a changed run of 1 to 48 compact
characters in each file. Skip differences from hyphens or punctuation
alone. Require glyph verification. This diagnostic deliberately inspects
both versions to find local edits. Do not pool these positions with the
main benchmark or presume a change in meaning.
