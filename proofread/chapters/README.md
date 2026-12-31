# Where did a quotation come from?

A reviewer writes a question. The authors include that question inside a
reply, sometimes with the original headings and bibliography. If a note
was about the question, copying it to the response may change its meaning.
Use `@chapters` with lines of selectable text in physical reading order.
Page, line and candidate indices are zero based.

```mbt nocheck
let book = @chapters.chapters([
  ["Reviewer #3:", "Comment"],
  ["Author response:", "References", "Reviewer #3:", "Comment"],
]).unwrap()
let a = book.place(0, 1).unwrap()
let b = book.place(1, 3).unwrap()
assert_eq(b.part, @chapters.AfterReply)
assert_true(@chapters.needs_check(a, b))
```

An empty page breaks the chain. An empty string stands for a skipped
line on a readable page. The index returns the original heading strings
so that a reader can inspect the PDF. Do not display them as markup.
`AfterReply` records an earlier heading when the local context was
interrupted. Its speaker is uncertain.

For a reader who wants to stay in the original section, use
`corresponding` with all exact candidates in order and a `Reading` for
each. One section and reviewer number must match. Supply up to 512 UTF-16
units on either side and at most 680 for the selection. `together` requires
at least 20 letters in that selection, at least 12 matching letters on each
side and 48 adjacent matching non-space characters overall. Getting a match
does not certify the identity of a reviewer or the meaning of a sentence.

Check `intersections` on the full set of old ranges, then on the proposed
ranges plus earlier commitments. Exclude *both* sides of conflicts before
offering grouped review. A change of reading, a missing printed anchor or
insufficient surrounding text can still require individual review. Obtain
the reader's choice before writing. Keep the action reversible.
