# A printed hyphen in a repeated word

A reader highlights *Bristol-glazed* on a catalogue page. The other
edition prints *Bristol-* on one line and *glazed* on the next. The term
occurs elsewhere, too. The following check asks whether each side of an
already proposed pair has a unique passage in both editions.

Use the full raw text of every page in reading order. A range is half
open and its offsets count UTF-16 units in a single page. Preserve the
line feed in the selection. Add `"ElephantLikeCode/page_ferry/proofread/anchors"`
to your package imports. In this preview the package is available from
the attached local source.

```moonbit
test "compare a printed compound across editions" {
  let pre = "The catalogue mentions a blue jar from the west bank. It arrived on the final ferry with a letter. The keeper placed the "
  let post = " vessel in a wooden case beside the window until the conservator could inspect the handle and check the receipt."
  let x = "Bristol-\nglazed"
  let y = "Bristol-glazed"
  let label = "A pale Bristol-glazed jar stands by the door."
  let first = @anchors.Book::new([label, pre+x+post]).unwrap()
  let last = @anchors.Book::new([label, pre+y+post]).unwrap()
  let a : @anchors.Range = { page: 1, start: pre.length(), end: pre.length()+x.length() }
  let b : @anchors.Range = { page: 1, start: pre.length(), end: pre.length()+y.length() }
  let clue = @anchors.check(first, a, last, b).unwrap()
  assert_true(clue.before >= 64 && clue.after >= 64)
  assert_true(clue.also_inline)
  let second_copy = @anchors.Book::new([pre+y+post, pre+y+post]).unwrap()
  assert_eq(@anchors.check(first, a, second_copy, b), None)
}
```

The selected spelling must retain the same letters, case and dash. For
the surrounding prose the checker compares spaces as runs and keeps
punctuation and word boundaries. Each side must match at least 64
non-space units. A separate, deliberately broader search removes spaces
and several dash characters when looking for duplicate passages.
The two checks play different roles. For example, “apart” and “a part”
cannot establish a match but can veto uniqueness.

A positive result supports a reading prompt only. Check both headings,
the speaker, the printed rectangles, existing annotations, other claims
on the same text and the meaning of the note before taking action. A
missing result may reflect a duplicate, an alternative spelling, a short
passage, an invalid range or an exhausted budget. It is never permission
to copy, delete or silently move a note.

A book is a snapshot with a bounded lookup budget. Reuse it within a
comparison. Each book accepts 1 to 1,200 pages, up to 3,000,000 UTF-16
units, and up to 384 distinct spelling checks within its budget.
`also_inline` records whether the intact spelling appears on a line in
each edition. It does not determine the origin of a quotation.
