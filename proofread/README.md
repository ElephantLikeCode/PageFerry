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
