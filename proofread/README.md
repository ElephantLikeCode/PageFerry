# Proofreading a printed quotation

Import `"ElephantLikeCode/page_ferry/proofread"` in your MoonBit module. This
package reads strings or arrays supplied by the application. It does not
open PDF files, choose a candidate for the user or write an annotation.
It is available in the development sources. The previously published
0.10.0 package predates this API.

## One extracted page

```moonbit
test "original offsets survive CRLF and indentation" {
  let page = "🌊 calibra-\r\n  tion results"
  guard @proofread.find_on_page(page, "calibration") is Ok(hits) else {
    fail("invalid input")
  }
  assert_false(hits.truncated)
  assert_eq(hits.hits.length(), 1)
  let first = hits.hits[0]
  assert_eq(first.start, 3)
  assert_true(first.joined)
  assert_eq(page[first.start:first.end].to_owned(), "calibra-\r\n  tion")
}
```

`find_on_page(page, quote, limit=20)` uses UTF-16 code units, zero-based
starts and exclusive ends. A valid search with no hits returns `Ok` with
an empty array. A malformed or oversized query returns `Err`. A caller can
request 1–80 results. When more are found, `truncated` is true. Results
appear in the order of the supplied string. Extract columns in the order
in which people read them.

- Retain actual line endings. Short whitespace runs collapse to one space.
  An ASCII hyphen or U+2010 followed by one line break and optional indentation
  is a potential cut only between two lowercase ASCII letters on each side.
  Paragraph gaps, explicit compound hyphens without a break, mathematical
  minus signs and numeric ranges remain distinct.
- The search tests two readings of the page and quote. One retains the
  potential dashes. The second joins at every qualifying cut. A hit found
  by both readings appears once, with the literal reading preferred.
  The algorithm does not enumerate mixed choices. `joined` flags a hit
  obtained by joining part of the excerpt or query.
- A single U+FFFD inside a query of at least 32 units, with eight or more
  units on each side, can stand for a single Latin or Greek letter.
  `unknown_letter` flags a candidate produced by that search. Verify the
  original page. A bad glyph never proves a spelling.
- The page limit is 240,000 units and 8,192 possible cuts. The unprocessed
  quote has a 4,096-unit ceiling. Search keys must have 8–440 units after
  whitespace is normalized. Search is case sensitive and does not expand
  ligatures or apply OCR. Unsupported controls and bidi overrides or isolates
  produce `UnsafeText`.

## A compound next to a discretionary break

In a quotation with both *long-term* and *calibration*, the printer
may wrap both words after a dash. Keeping both dashes changes the
second word. Removing both changes the first. Use the additional
`find_with_compounds` search if the original line breaks are available.

```moonbit
test "retain the first dash and join the other word" {
  let printed = "long-\nterm calibra-\ntion"
  let quote = "long-term calibration"
  guard @proofread.find_with_compounds(printed, quote) is Ok(r) else {
    fail("invalid input")
  }
  assert_eq(r.hits.length(), 1)
  let h = r.hits[0]
  assert_true(h.joined)
  assert_eq(printed[h.start:h.end].to_owned(), printed)
  let hints = @proofread.explain_compounds(quote, printed)
  assert_eq(hints.length(), 2)
  assert_true(hints[0].retain)
  assert_false(hints[1].retain)
  assert_eq(hints[0].offset, 4)
  assert_eq(hints[1].left + hints[1].right, "calibration")
}
```

The extra pass searches once without the internal dashes, then checks
each intervening gap. A fixed hyphen must have the same visible sign on
the other side, even if that sign is at a line end. A dash can be missing
only opposite an eligible break. Matching uses the original character
indices. It neither rewrites a page nor decides what a word means.

The original two readings still run first. The mixed pass ignores a
query with an unknown character and requires at least seven remaining
units after indexing the hyphens. Results are merged in page order up
to the same limit. The lower-level `locate_mixed` receives two arrays
of possible **line-end** indices. Never mark every hyphen optional.
Use the original text and check the page before confirming an excerpt.

For a complete mixed pair, `explain_compounds(earlier, revised)` returns
the breaks that the opposite printing resolves. Each `offset` is a UTF-16
index into the indicated input. A line-final hyphen in both printings at
the same place gives no hint. The adjacent runs of lowercase letters may
be fragments. Empty hints do not establish equivalence. This is a reading
aid for a selected candidate, with a 4,096-unit bound on each input.

## Recover a prefix on the previous line

In the revision, a short highlight may cover only the second line of a
word. Before offering a longer candidate, compare the two selections as
printed. `compound_line` accepts one line feed immediately after a
literal ASCII hyphen or U+2010. Both selections must contain the same
dash and identical letters. Each side holds 2–24 ASCII letters.

```moonbit
test "the beginning of a marked word moved to the preceding line" {
  let hit = @proofread.compound_line("re-opening", "re-\nopening").unwrap()
  assert_eq(hit.display(), ("re-opening", "re-↵opening"))
  assert_true(hit.selects_tail("opening"))
  assert_eq(hit.head, "re-")
  assert_true(@proofread.compound_line("re-opening", "opening") is None)
  assert_true(@proofread.compound_line("re-opening", "reopening") is None)
}
```

The display arrow is a reading cue. Retain the original text for lookup
and export. A host must check the word boundaries, require both candidate
ranges to end on the same glyph of the same page and verify what the
reader selected. A different occurrence of *opening* would also pass
the string test on its own.

## Two copies with the same surroundings

`repeated_passages` finds a subset worth inspecting, even if a proposed
match looks exact. Supply two to twelve distinct locations. Each uses
the same fields as the original `Neighbourhood`. Results stay in the
supplied order, with zero-based indices. There is no automatic choice.

```moonbit
test "two captions share the nearby wording" {
  let old : @proofread.Neighbourhood = {
    before: "(A) An observer used the painted scale to find the ",
    selected: "tide line",
    after: " on every photograph taken at the harbour.",
  }
  let west = { ..old, before: "(B) An observer used the painted scale to find the " }
  guard @proofread.repeated_passages(old, [west, old]) is Some(report) else {
    fail("expected two alternatives")
  }
  assert_eq(report.marker, Some("(A)"))
  assert_eq(report.alternatives.length(), 2)
  assert_eq(report.alternatives[0].marker, Some("(B)"))
  assert_eq(report.alternatives[1].index, 1)
}
```

Each flank must share at least 24 consecutive non-space characters,
including at least 12 letters in supported writing systems. The counts
are Unicode scalar values in the supplied text. This differs from the
UTF-16 offsets used by `find_on_page`. The quotation is case sensitive,
with whitespace folded and printed dashes retained. The nearest
parenthesized capital such as `(A)` is a hint. It may be an item label
or ordinary prose. The reader never infers a figure number from it.

The limit on each side is 512 UTF-16 units, the selection limit is 680.
Invalid inputs, unsafe controls and fewer than two qualifying copies
return `None`. That value gives no assurance that a location is unique.
The caller must check the actual PDF before moving a mark.

## Distinguish a review from the same text in a reply

If several places repeat the selected words, pass the complete lines
*before* each occurrence on its own page. Use extraction order. Skip
the current line. Supply the old page first, then two to twelve
destinations. Cap each prefix at 48 lines and 4,800 UTF-16 units.

```moonbit
test "a reviewer is quoted in the author's reply" {
  let review = "Reviewer #1\nSummary:"
  let reply = "Author response:\nReviewer #1\nSummary:"
  let labels = @proofread.heading_cues([review, reply, review])
  assert_eq(labels.length(), 3)
  assert_eq(labels[0], "Reviewer #1")
  assert_eq(labels[1], "Author response:")
  assert_eq(labels[2], "Reviewer #1")
  assert_eq(@proofread.heading_cues([review, review, review]).length(), 0)
}
```

Render nonempty entries as **plain text**. They are literal nearby
headings. An empty array means no distinguishing evidence. A heading
does not prove authorship or visual reading order, particularly on a
multi-column page. The comparison never assigns scores, selects a
location or changes the annotation.

## Track a repeated review across pages

A reply can introduce itself several pages before it quotes a review.
Pass the physical lines of the entire document once, in reading order.
Keep the same zero-based page and line indices when asking about the
first marked line. A repeated reviewer number can appear in both sections.

```moonbit
test "same quotation and reviewer number in two different sections" {
  let old = @proofread.review_outline([
    ["Reviewer #1", "How wide is the channel?"],
  ]).unwrap()
  let new_book = @proofread.review_outline([
    ["Author response:"],
    ["Reviewer #1"],
    ["How wide is the channel?"],
  ]).unwrap()
  assert_eq(old.section(0, 1), Some(@proofread.ReportText))
  assert_eq(new_book.section(2, 0), Some(@proofread.ReplyText))
  assert_eq(old.change(0, 1, new_book, 2, 0), Some(@proofread.EnteredResponse))
  let chain = new_book.headings(2, 0)
  assert_eq(chain[0].literal, "Author response:")
  assert_eq(chain[1].page, 1)
  assert_eq(old.change(0, 1, new_book, 2, 1), None)
}
```

An empty page ends the previous section. To omit the content of a body
line without removing its address, use an empty string for that line.
An empty book or a book exceeding 4,096 pages, 200,000 lines or 4,096
events returns `None`. Use a change as a reason to ask for review.
`NoChange` can also mean no title was recognized. A changed number can
simply reflect a new report inserted earlier. Display titles as plain text
and let the reader see the printed pages.

## Preview a single original rectangle

Use `preview_frame` for short selections on the same page. Supply the
selected BMP text on each page, the corresponding eight-value grids,
the old PDF quadrilateral in Z order and two aligned grayscale crops.
Pass the pixel width and height followed by one array per crop in row-major
order, with black at 0 and white at 255. See [the checks and bounds](https://github.com/ElephantLikeCode/PageFerry/blob/main/proofread/frame.mbt).

A true result lets a host offer a visual comparison. First read the
rectangle back against the full glyph arrays on both pages. Display the
surrounding text and the original note. The same pixels can represent
a different measurement after an edit. Require the reader to approve
each placement. Recheck the original documents when resuming a session.

## When the host already knows the glyph layout

- `locate_printed` is the underlying bounded substring search. Supply
  normalized text, strictly increasing positions of verified line-end
  dashes and up to 96 context units on either side. Five integers per
  candidate encode start, end, left match length, right match length and
  flags (1 for a joined mark, 2 for a damaged character). The 81st hit is
  an overflow sentinel for callers showing 80. Use this API to select which
  layout-supported breaks may be joined.
- `compare` takes two `Neighbourhood` values. `Reading` distinguishes a
  changed selection, edits before or after it, edits on both sides,
  matching context, insufficient surrounding text and uncertainty.
- `printed_context` takes two `Neighbourhood` values. When one word moves
  across lines with its hyphen intact, it can return the inline spelling
  plus 72 UTF-16 units on each side. Read this as a preview. Word spaces
  are significant and another split word in either margin blocks it.
  Check the PDF, competing locations and title before offering any action.
- `compare_places` retains candidate order. Its input is the old quotation
  followed by two to twelve alternatives. Each consists of three strings
  (before, selected, after). See [the source](https://github.com/ElephantLikeCode/PageFerry/blob/main/proofread/places.mbt)
  for the packed output used by the browser.
- `printed_line` checks one horizontal band against an eight-value glyph
  grid. It yields an empty result or a half-open range. A reader must
  also check the proposed line against the actual rendered page. A
  coordinate match alone is insufficient.

Run `moon test proofread --target js` and `moon test proofread --target wasm-gc`
from the module root. The browser reader additionally checks page geometry,
competing claims and PDF permissions.
