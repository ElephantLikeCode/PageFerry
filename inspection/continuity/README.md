# Verifying a proposed highlight

The `inspection/continuity` package evaluates **one supplied location**. It has no PDF dependency, ranking step or access to other candidates. A positive result means that a text check passed. The calling reader still has to verify the document, section, unique occurrences, geometry, editability and any existing notes.

Import `"ElephantLikeCode/page_ferry/inspection/continuity"` in your `moon.pkg`.

```moonbit
test "context around the same short expression" {
  let l = "The observers recorded the crossing time at the first station. The wind vane was then placed between the two samples on "
  let r = " near the water. A second reader wrote down the value with a pen before moving to the other recording station across the bay."
  assert_true(@continuity.passage(l, "May", r, l, "May", r) is Extended)
  assert_true(@continuity.passage(l, "May", r, l + "not ", "May", r) is Uncertain)
  assert_true(@continuity.continuity(l, "the last working day", r, l, "the last working day", r) is NeedsDistinctAnchors)
  let lead = "The copies lay on the table. A field report describes the original survey and the position of the eastern pier. At the inlet, the "
  let tail = " was 5.2 mm. The second observer repeated the survey by hand at every station on the incoming tide. Record the instrument number."
  assert_true(@continuity.continuity(lead, "median error", tail, lead, "median error", tail) is Retained)
  assert_true(@continuity.contested(l, r, "a different opening", " other text", l, r))
}
```

## Text on both sides

Supply the left context, highlighted text and right context of the old quotation, then the same three pieces from the proposed new location. Keep punctuation and surrounding spaces. Do not include the selection in either context.

* `continuity` checks relatively long marks. `Inspect` means stop. `NeedsDistinctAnchors` requires a separate check for unique text on **both** sides in both documents. `Retained` and `SameLayoutText` distinguish literal equality from the narrow layout normalization used here.
* `passage` supports shorter marks inside a longer matching passage. The output distinguishes `Uncertain`, `Bounded` and `Extended`. The sample reader demands additional evidence for a bounded span and never transfers just because a short phrase was found.
* `contested` takes three pairs of adjacent search strings, one pair each from the source, first candidate and an alternative. A true result warns that a balanced alternative may fit better. It never returns a replacement location.

## Limits

Repeated boilerplate, corrected numbers and moving a quotation to a reply can all change what a note means. Text continuity cannot determine what a reader intended. Never silently treat an unresolved role change as proof. Keep the original PDF and make all automatic selections reversible.
