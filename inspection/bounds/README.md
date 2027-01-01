# References to a quantity outside a highlight

Import `"ElephantLikeCode/page_ferry/inspection/bounds"` in your package. The document adapter identifies the selected phrase and extracts measurement keys from the note and the two versions of its sentence. Pass the keys in printed order separated by `|`. Use one letter per quantity, `L` before the highlight, `Q` inside it and `R` after it. Preserve signs, operators, units and case when making keys.

```moonbit
test "the note quotes the old waiting time" {
  let result = @bounds.citation("18min", "18min|60%", "12min|60%", "RR", "RR")
  assert_true(result is Compare(0, 0))
  assert_true(@bounds.citation("18min", "18min|18min", "12min|18min", "RR", "RR") is Ambiguous)
  assert_true(@bounds.citation("18mg", "18min", "12min", "R", "R") is NoLink)
}
```

`Compare` returns zero-based indices into the source sentence and note. The target slot is at the same ordinal. The caller still has to establish that the two passages correspond. Ask before replacing a measurement. Someone recording what the first edition said may need to keep the old note.

A list accepts at most 16 keys of 1–64 UTF-16 code units each. Ambiguous or unmatched references should remain available for review. `edge_citation` checks one side of a quotation when the other side also changed. Its result is advisory and requires a separate check of the text between the measurement and the highlight. `enclosure` checks the surrounding text for the relocation path.
