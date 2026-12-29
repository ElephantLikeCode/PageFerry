# Check a highlight after export

Import `"ElephantLikeCode/page_ferry/glyphs"` in `moon.pkg`.
Build one `GlyphSheet` per page from line lengths and glyph boxes in
reading order. Retain empty lines. Both the boxes and saved highlights
use left, top, right and bottom in the same coordinate system.

`covered` returns zero-based pairs of line and glyph indices. A centre
exactly on the right or bottom edge is outside. Overlapping rectangles
cover the same glyph once. A result of `None` means invalid geometry or
a work limit. An empty array means the query succeeded and selected
nothing.

Check page identity first, then pass the expected and recovered
sequences to `check_glyphs`. An `Identical` result requires reading order
to match. A high overlap score can hide reordered text. Use the same
extractor and whitespace policy for both sequences. This rectangular
test does not establish the area of an arbitrary tilted quadrilateral.
