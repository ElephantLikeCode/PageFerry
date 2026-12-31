# Review one sheet of candidate locations

Use `ElephantLikeCode/page_ferry/inspection/sheet` for a short **manual**
review. Use `inspection.Inspection` instead for a random audit of existing
automatic decisions.

1. Collect up to eight distinct, increasing, zero-based row IDs. Keep the
   note, candidate and location snapshots on the host.
2. Show the row returned by `current()`. Pass the row ID back with the
   decision. `choose` rejects late events for previous rows. `back()`
   removes the last choice and reopens that row.
3. Recheck every location, note and eligibility rule against the current
   document. Provide only the IDs still valid to `finish`. A changed list
   cancels the entire sheet. Even an unmarked row must still agree.
4. Apply the returned IDs together. Leave all other rows pending.
   An empty list means that the user selected nothing. `None` means no
   decision can be applied. Closing early requires no cleanup or write.

The library does not inspect documents or verify content. The caller
must detect content changes even when the row number hasn't changed.

```moonbit
fn proof_example() -> FixedArray[Int]? {
  let ids : FixedArray[Int] = [2, 5, 8]
  let page = @sheet.ProofSheet::new(ids).unwrap()
  // The caller shows each row before collecting the reader's decision.
  for id in ids {
    if !page.choose(id, id != 5) {
      return None
    }
  }
  // The host verified that all three rows in this example still agree.
  page.finish([2, 5, 8])
}
```

## Show which words changed

Call `@sheet.compare(old, fresh, region)` three times, once for the text
before the highlighter (`Before`), once for the marked text (`Selected`)
and once for the text after it (`After`). It returns one `Passage` per
edition. Display its original substring from `start` up to (excluding)
`end`. All ranges, including `changes`, are absolute UTF-16 code unit
offsets into that particular input string. Escape document text when
rendering HTML. Include the original line breaks in the display.

The comparison aligns letter runs, numbers and punctuation by a weighted
longest common subsequence. A shared run near the outer edge determines
how much surrounding text to show. Different line lengths can otherwise
turn text just outside an excerpt into an apparent insertion. If that
edge cannot be aligned, the margin is shown without edit marks and
`anchored` is false. This is distinct from proof that the wording agrees.
The entire marked portion is always shown.

An English word split across a hyphen and LF can match an intact spelling.
That pairing is a display aid. It cannot decide whether the hyphen belongs
to the word, or whether the attached note still applies. Literal hyphens
remain visible. Malformed UTF-16 or more than 384 units on either side
returns `None`. The dynamic program has a fixed maximum of 385 × 385 cells.
