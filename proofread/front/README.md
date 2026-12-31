# Reading a moved abstract

A publisher may insert an assessment between the article title and the
abstract. This module compares two measured first pages at a proposed
highlight. It separates three questions.

* `check` looks for the same printed title, a compatible article identifier,
  the same abstract heading, a literal quotation and long matching context.
* `caution` can withhold an older recommendation when the identifiers,
  title, wording or number of occurrences have changed. The first warning
  may coexist with other changes. No warning does not imply approval.
* `review_title` requires an explicit human decision. It returns both
  printed titles and stamps only after rechecking both sides of a unique
  quotation. A changed passage can therefore stay out of a group even if
  all of its neighbours are candidates.

## What changed near the highlighted words?

Use `review_edits` when both editions have the same identifier family,
section heading and exact quotation. The caller must establish uniqueness
in both documents before passing `unique=true`. The result can include one
edit before the quote, one after it, and the title when it changed.
A missing result means the evidence was insufficient or no local edit
was found. It cannot authorize a transfer.

For two strings, `excerpt_change` returns a single bounded edit with
short margins. Set the last argument to true for text preceding the
highlight so the scan begins at the right edge. For a following sentence,
start at the left. A change from “within 2.05 days of being released.”
to “within -2.06 days of being released.” marks both numbers, including
the sign. One side may be empty for an insertion or deletion. Treat all
fields as document text and use text nodes when displaying them.

## Consumer example

Import `ElephantLikeCode/page_ferry/proofread/front` in a MoonBit package
that depends on the local module. The following synthetic example is run
as a separate consumer of the archived library.

```moonbit
fn survey_sheet(title : String) -> @front.Cover {
  let stamp = "https://doi.org/10.99001/example.lock-survey"
  let rows : Array[@front.Row] = []
  let mut raw = ""
  let row = fn(text : String, y : Double, size : Double) {
    rows.push({ first: raw.length(), left: 45.0, right: 465.0, base: y, size, clean: true })
    raw += text + "\n"
  }
  row("Example journal " + stamp, 18.0, 8.0)
  row("1 of 12", 18.0, 8.0)
  row(title, 680.0, 20.0)
  row("Harbour Museum", 640.0, 10.0)
  row("Abstract", 580.0, 15.0)
  row("Before the tide turned, two observers walked the northern bank.", 554.0, 10.0)
  row("They compared the route with the previous winter survey.", 540.0, 10.0)
  let text = "The final passage was closed"
  let start = raw.length()
  row(text + " after the storm.", 526.0, 10.0)
  row("The clerk checked the first logbook before recording the change.", 512.0, 10.0)
  row("The notes are kept at the public archive.", 498.0, 10.0)
  {raw, rows, foot: [stamp, stamp, stamp], start, end: start + text.length()}
}

test "a changed title still needs a reader" {
  let first = survey_sheet("Navigation at the Eastern Lock")
  let second = survey_sheet("Winter navigation at the Eastern Lock")
  assert_true(@front.check(first, first) is Some(_))
  assert_eq(@front.caution(first, second), Some(@front.Title))
  assert_eq(@front.check(first, second), None)
  assert_true(@front.review_title(first, second, unique=true) is Some(_))
  assert_eq(@front.review_title(first, second, unique=false), None)
}
```

## Contract for a PDF adapter

Supply the original page text and ordered line starts as UTF-16 offsets.
The half-open highlight interval must exclude whitespace at its ends. The
first line starts at zero. Measure upright coordinates from the lower left.
Use `clean=true` only for lines with verified advances, baselines, glyph
heights and reading direction. The example uses fixed illustrative bounds.

This checker recognizes a narrow layout with the printed identifier near
the foot of the page but early in extraction order, followed by a larger
title and a distinct Abstract, ABSTRACT or 摘要 heading. The host must verify
the paginated footers on pages 1–3, gather their full printed DOI strings
and rule out scanned, rotated, uncertain or obstructed ranges. The host
also verifies uniqueness across both documents, competing annotations and
exported highlight geometry. Never infer a version by removing the last
number from an arbitrary DOI. Changing version numbers are recognized only
for the supported eLife record form.

The automatic check keeps case, punctuation, printed hyphens and word
boundaries. It compares at least 64 non-space UTF-16 units per side and
extends to a punctuation boundary where possible. The title review can
also use a complete identical shorter flank of at least 40 such units
when the opposite one has at least 64. A text match does not establish
that a reader's note remains true. This library does not access the web
or open PDF files.
