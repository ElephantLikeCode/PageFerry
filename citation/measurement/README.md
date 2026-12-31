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

## Read several identical captions

Pass the short tails **after** a verbatim selection to
`@measurement.printed_pairs(tails)`. Put the source first, followed by two
to twelve candidates. For example, after a repeated phrase the three
tails might start with “ in the first [0, 4] minutes”, “ in the first
[15, 24] minutes” and “ in the first [0, 4] minutes”. The labels returned
in input order are `["[0, 4]", "[15, 24]", "[0, 4]"]`.

The function compares the words before the pair and the first word after
it. Each tail is limited to 220 UTF-16 units. Signs and decimal precision
are preserved, spacing is normalised. There must be a difference and a
single, comparable pair in every tail. An interval and a reference list
can look alike. A matching number does not decide where to put a note.
