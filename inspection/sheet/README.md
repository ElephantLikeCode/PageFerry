# Review one sheet of candidate locations

## Classify a selection before collecting a vote

Call `@sheet.selection_delta(old, next)` on the two raw selected strings.
The result can change the reading order and the interface. It must never
be used on its own to infer an annotation's location or approve a transfer.

* `SamePrint` keeps punctuation, digits and letter case. It coalesces
  adjacent ASCII space, tab, CR and LF, ignores outer whitespace, and can
  keep a printed hyphen at a line break between two pairs of lowercase
  English letters.
* `BreakSpelling` allows a single such line-end hyphen to disappear on
  one side. A real compound can also have this form. Review both readings.
* `InspectText` includes other discrepancies, unsupported whitespace,
  invalid UTF-16, invisible formatting characters, an empty selection or
  more than 320 UTF-16 units. Show the whole of both selections if possible.

The method does not inspect the surrounding sentence. A negative word
outside the highlight may completely change a note's meaning.

## Trace a change back to the page

Use `locate_edit` to underline an edit near, and strictly outside, a
known selection. Pass the raw page, the selection's half-open UTF-16
range, and the unescaped lead, changed words and tail of an excerpt.
Use `Before` for a preceding passage or `After` for a following one.
`Selected` is deliberately unsupported here. The returned pair indexes
the original page, even across newlines or surrogate pairs.

The function collapses spacing and preserves case, signs and printed
hyphens. It requires a unique full excerpt, ten or more context units,
a non-empty edit and a local window of at most 2,800 UTF-16 units.
An ellipsis within the marked run, bidirectional controls, a repeated
occurrence or an incomplete English word can suppress the trace.
Do not map these offsets directly to coordinates without checking the
host's glyph map. The browser independently verifies the literal text,
geometry and the currently chosen candidate before drawing. An underline
is a local display aid. It never becomes an annotation in the exported PDF.

## Review a group of candidates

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
  guard @sheet.selection_delta("inven-\ntory", "inventory") is BreakSpelling else { return None }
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
