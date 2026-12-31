# Read the next measurement

Call `@measurement.following_measure(earlier, later)` with the two text tails
starting immediately **after** identical selected text. Limit each tail to
512 UTF-16 units. The result includes the two printed readings and the
bounded sentence fragments from which they came. Keep the original PDF
available for checking.

For example, the tails `" wall. Depth was 12 cm."` and
`" wall. Depth was 18 cm."` yield the readings `12 cm` and `18 cm`.
A missing stop, changed prose, multiple edits or an unrecognised unit
can yield `None`. This does not confirm that the context is unchanged.
Stops are punctuation heuristics, so abbreviations can change the
window. No unit conversion, inference about the claim, or automatic
change to the selected passage is made.
