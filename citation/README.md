# Check the context of a quotation

Import `"ElephantLikeCode/page_ferry/citation"` in `moon.pkg`.
An unchanged highlight can still need review when the neighbouring
number, unit or wording changes. For instance,
`@citation.number_caption("x 1%", "x 2%")` returns `1% → 2%`.

Use `cue_edit` for a structured cue and `cue_caption` for a short
reader-facing label. The functions do not convert units or decide
whether a statement is true. A date or an identifier can also contain
numbers.

For layout evidence, keep the raw printed text, normalized search
positions and glyph geometry together. Treat a missing or ambiguous
witness as a reason for review. A concordance contains excerpts from
the source material. Check it for confidential text before sharing.

## Check a proposed page counter

Some generators paint a footer before the body, so the first extracted
line can look like a changed heading. Supply the zero-based physical page
index, page count, glyph grid, view box and unit to
`PrintedPage::page_counter`. Only the literal form `i of n` in the lower
right is eligible. Page labels in the body do not qualify.

Build a `CounterRun` with `CounterRun::from_pages` in physical order.
The selected page is in the middle, except at the ends of the book.
Build a separate run from the other edition. A positive
`CounterRun::explains_difference` says only that removing the measured
labels makes the two heading lists equal. Also compare the section,
`PrintedPage::same_display_titles`, the text, the geometry and any
competing claims. Never delete numbers from the document.

## Preserve a printed hyphen

`ReflowPage::whole_compound` checks a single printed word split after
its hyphen in one edition, including independent spelling evidence.
`ReflowPage::literal_compound` accepts some words with no other intact
copy. Use this second test only when placement is already undisputed.
Both require physical evidence and unique matching prose on both sides.
A slot with a different spelling, case or punctuation needs review.

The [counter fixtures](https://github.com/ElephantLikeCode/PageFerry/blob/main/citation/page_counter_test.mbt)
and [compound fixtures](https://github.com/ElephantLikeCode/PageFerry/blob/main/citation/literal_compound_test.mbt)
show how the checks behave when evidence is missing.

## Match the enclosing section

For a token far below its heading, start with
`PrintedPage::preceding_heading`. Preserve the difference between a
page that can be searched further back and a page that could not be
checked. Use `SpellingBook::unique_heading` for both editions. Build
`TitleSheet` entries with `PrintedPage::title_sheet` and pass the heading
sheet first, followed by earlier sheets in reverse order, to
`same_lineage`. A chapter change can invalidate a matching subtitle.
These calls use one-based sheet numbers and zero-based glyph positions.

`ReflowPage::anchored_compound` checks the entire printed compound and
its flanks. Supply independently verified section evidence in the host
before using this path. The text check cannot see a changed chapter on
an earlier page.

## Check a quotation in a numbered caption

Use `ReflowPage::figure_break` for one word rejoined after a line ending,
`figure_compound` for a whole hyphenated word and `figure_passage` for
a verbatim passage. Check the returned optional code for presence.
Keep the printed heading for display. An accepted passage still says
nothing about an arrow or a handwritten mark over the image.

The [letter and glyph checks](https://github.com/ElephantLikeCode/PageFerry/blob/main/citation/anchored_compound_test.mbt)
exercise both directions. The [caption checks](https://github.com/ElephantLikeCode/PageFerry/blob/main/citation/figure_break_test.mbt)
include changes to the figure number, panel letter and a value printed
well before the quotation.
