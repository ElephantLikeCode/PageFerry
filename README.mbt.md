# PageFerry

Check which notes still fit a revised paper. PageFerry locates passages, compares the surrounding text and checks what actually reached the saved copy. The host supplies text and page geometry.

[Try the English reader](https://pageferry.100elephants.top/en/) · [中文校样](https://pageferry.100elephants.top/) · [English study](https://pageferry.100elephants.top/proof/compare.en.html) · [Source and tests](https://github.com/ElephantLikeCode/PageFerry)

```sh
moon add ElephantLikeCode/page_ferry@0.13.0
```

## New in 0.13.0

The root package also exports `notes_markdown_en(source)`. It builds an English
reading list from the same `SourceNotes` used by `notes_markdown(source)` for
Chinese. Both keep notes, names, replies and passages in their original
languages and escape Markdown markup supplied by the document.


A reader highlighted *average waiting time* and wrote “cite 18 min”. The highlighted words did not change, but the new sentence says 12 min. The UI can now show the conflicting amounts before that note travels to the new copy. The same checks are available as pure MoonBit packages.

| Package under `ElephantLikeCode/page_ferry/inspection` | What it does |
| --- | --- |
| [bounds](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/bounds) | Connect a measurement in a note to its old and revised context. |
| [reviewcopy](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/reviewcopy) | Offer the original review when the author quotes it in a reply. |
| [sections](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/sections) | Detect conflicting numbered headings and check hyphen spacing. |
| [handover](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/handover) | Separate edited, verbatim, unresolved and omitted notes by PDF byline. |
| [continuity](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/continuity) | Test the text on either side of a proposed span. |

For a minimal example, import `"ElephantLikeCode/page_ferry/inspection/bounds"`. The call `@bounds.citation("18min", "18min", "12min", "R", "R")` returns `Compare(0, 0)`. Each R means the quantity follows the highlighted phrase. Keep the original note unless the reader chooses to update it. Each package above has a runnable example.

The library has no network or PDF parser dependency. The separate browser reader uses PDF.js and pdf-lib. A position match does not verify the interpretation of a note. Recheck important numbers, units and attributions before sharing a revision.

### Selection comparison

Import
`"ElephantLikeCode/page_ferry/inspection/sheet"` in your `moon.pkg`.
For example, `@sheet.selection_delta("inven-\ntory", "inventory")` returns
`BreakSpelling`. A change from `18` to `81` returns `InspectText`.
Even `SamePrint` says nothing about a sentence outside the selection.
Use this signal to decide what to display, never to approve a transfer.

[Try all three cases in the browser](https://pageferry.100elephants.top/#maps)
· [Selection and review API](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/sheet)
· [Context edits](https://github.com/ElephantLikeCode/PageFerry/tree/main/proofread/front)
· [Figure captions](https://github.com/ElephantLikeCode/PageFerry/tree/main/citation)

The library and its two command-line examples use only MoonBit and its
standard library. [Try the PDF reader](https://pageferry.100elephants.top/)
for a browser application that uses this library with PDF.js and pdf-lib.
The package itself does not parse or write PDFs.

The seven examples below use the imports of a separate application.
The repository tests them together in a clean consumer project on
JavaScript and Wasm GC with `python tools/check_module.py`.

## Check a compound across editions

See `proofread/anchors/README.md` for a separate example with two
editions of a catalogue. This module assesses matching passages before
and after a retained hyphen. Its result is a prompt for human review.

## Inspect an excerpt

Run these commands from the module source directory. The first command
uses a built-in example. The second supplies two revised pages and shows
every candidate as JSON.

```sh
moon run cmd/quote --target wasm-gc
moon run cmd/quote --target wasm-gc -- --before "At the inlet, the median error was 3.2 mm." --after "Introduction." --after "At the inlet, the median error was 5.2 mm." --quote "median error" --json
```

The exact phrase moves to page index 1. The result includes
`EditedContext` and `3.2 → 5.2`. A number can also be a date or identifier.
The label expresses a textual difference and makes no numerical judgement.

Use repeated `--before` and `--after` arguments for separate pages. Add
`--prefix` or `--suffix` to distinguish repeated original quotes. The CLI
prints Chinese Markdown for a single candidate. Shell history may retain
command-line arguments. Use the in-process API for confidential material.

## Use the text API

Import `"ElephantLikeCode/page_ferry/plaintext"` in the consuming
`moon.pkg`. For one quotation, call `compare` directly.

```moonbit nocheck
///|
fn check_value() -> String? {
  let before = ["At the inlet, the median error was 3.2 mm."]
  let after = ["Introduction.", "At the inlet, the median error was 5.2 mm."]
  guard @plaintext.compare(before, after, "median error") is Ok(report) else {
    return None
  }
  guard report.candidates.length() == 1 else { return None }
  Some(report.candidates[0].numeric_change)
}
```

- [Plain text](https://github.com/ElephantLikeCode/PageFerry/blob/main/plaintext/pkg.generated.mbti)
  accepts original page strings. Retain two `Document` values for repeated
  use. Call `select` on the old one, then `inspect` with the revised document
  and the original range. A tie in the original is an `AmbiguousSource` error.
  A missing destination is a successful inspection with zero candidates.
- Returned ranges use zero-based physical pages and half-open UTF-16
  offsets into the **unmodified** input. Use `slice` on the matching document.
  Inspect the optional continuation for a quotation split across two pages.
  Retrieval ignores whitespace. The `difference` field compares original
  spelling and spaces within the selection and its bounded frame.
- The text adapter accepts at most 1,700 pages and 4,000,000 UTF-16 units
  per document. The quote and each optional anchor may contain at most
  1,600 units. Exclude outer whitespace from the quote. Keep it in the
  adjacent anchors when needed.
- [Citation evidence](https://github.com/ElephantLikeCode/PageFerry/blob/main/citation/pkg.generated.mbti)
  includes printed-page sequences, edition changes, exact occurrence
  checks and a Markdown concordance. Import
  `"ElephantLikeCode/page_ferry/citation"`. An inspection's `entry(index=0)`
  converts the first candidate to a pending entry for `@citation.concordance`.
  No export includes a comment field. The excerpt itself can remain sensitive.

## Find a word split across two lines

Import `"ElephantLikeCode/page_ferry/proofread"` in your `moon.pkg`. Pass one
physical page with its original line endings. Each candidate points back to
the input, including the dash, line break and indentation. For example,
the following function returns `Some("calibra-\ntion")` (with a real line
break) when called on `"Local calibra-\ntion changed."`.

```moonbit nocheck
///|
fn inspect_cut(page : String) -> String? {
  guard @proofread.find_on_page(page, "calibration") is Ok(found) else {
    return None
  }
  guard !found.truncated && found.hits.length() == 1 else { return None }
  let hit = found.hits[0]
  guard hit.joined && !hit.unknown_letter else { return None }
  Some(page[hit.start:hit.end].to_owned())
}
```

The result is a hint for inspection. A hyphen can be part of a word.
A repeated passage can have different meanings in the two editions.
[Search limits and the raw-layout API](https://github.com/ElephantLikeCode/PageFerry/blob/main/proofread/README.md)
describe the flags and offset convention.

## Check the first line of a compound

A text search can return *opening* when the old highlight covered
*re-opening*. If another candidate includes the preceding line, compare
the printed strings before offering to change that range. This function
returns the missing part. It does not mutate either highlight.

```moonbit nocheck
///|
fn omitted_prefix(old : String, full : String, short : String) -> String? {
  guard @proofread.compound_line(old, full) is Some(line) else { return None }
  if line.selects_tail(short) {
    Some(line.head)
  } else {
    None
  }
}
```

The text alone cannot prove that two ranges overlap. Check their page
and common endpoint in the PDF. See [the reading API](https://github.com/ElephantLikeCode/PageFerry/blob/main/proofread/README.md)
for exact limits. For page totals such as `4 of 12`, the
[layout API](https://github.com/ElephantLikeCode/PageFerry/blob/main/citation/README.md)
requires a run of three adjacent measured footers.

## Check which section contains a quotation

When a reply quotes a review, both passages can have the same words and
reviewer number. Import `"ElephantLikeCode/page_ferry/proofread"` and
pass the extracted lines for each physical page. This example compares
the first marked line on each side. Each page and line index starts at zero.

```moonbit nocheck
///|
fn entered_reply(
  first : FixedArray[FixedArray[String]],
  second : FixedArray[FixedArray[String]],
) -> Bool? {
  guard @proofread.review_outline(first) is Some(left) else { return None }
  guard @proofread.review_outline(second) is Some(right) else { return None }
  guard left.change(0, 1, right, 2, 0) is Some(change) else { return None }
  Some(change == @proofread.EnteredResponse)
}
```

`Some(true)` is a reason to check the citation. `Some(false)` does not
establish a safe match. The outline may be incomplete. `None` means that
an outline or address could not be checked. The
[proofreading examples](https://github.com/ElephantLikeCode/PageFerry/blob/main/proofread/README.md)
also show how to find the printed title that led to a decision.

## Compare three passages around the same note

In the [field note example](https://pageferry.100elephants.top/#tidelog),
a reader highlights *north-facing*. The revised measurement is in the
next sentence. The author also quotes the old sentence in a response.
Import `"ElephantLikeCode/page_ferry/proofread"`,
`"ElephantLikeCode/page_ferry/proofread/quotation"` and
`"ElephantLikeCode/page_ferry/citation/measurement"`.

```moonbit nocheck
///|
fn changed_reading() -> (String, String)? {
  let source : @proofread.Neighbourhood = {
    before: "At dawn we recorded the water level at the ",
    selected: "north-facing",
    after: " wall. The difference was 12 cm between the two gauges.",
  }
  let revised = {
    ..source,
    after: " wall. The difference was 18 cm between the two gauges.",
  }
  let quote = { ..source, selected: "north-\nfacing", }
  guard @quotation.quoted_context(source, revised, quote) is Some(runs) else {
    return None
  }
  guard runs.second_after > runs.first_after else { return None }
  guard @measurement.following_measure(source.after, revised.after) is Some(m) else {
    return None
  }
  Some((m.before, m.after))
}
```

The quotation preserves more of the old words, but the value a reader
needs to check is in the revised passage. The example returns
`Some(("12 cm", "18 cm"))`. The count comparison illustrates this
case only. It cannot choose a destination. Each tail is limited to 512
UTF-16 units and the value check covers one substitution with matching
units and surrounding text. It does not generalise to every unit or
sentence boundary.

## Verify a saved highlight

The `glyphs` subpackage requires version 0.11.0 or later. Import
`"ElephantLikeCode/page_ferry/glyphs"` in your `moon.pkg`.

A line contains three glyphs. The writer intended to mark all three,
but the right edge of the saved rectangle cuts through the third centre.
This example reports one missing glyph.

```moonbit nocheck
///|
fn missing_on_readback() -> Int32? {
  let boxes : FixedArray[Double] = [0, 0, 2, 1, 2, 0, 4, 1, 4, 0, 6, 1]
  guard @glyphs.GlyphSheet::new([3], boxes) is Some(page) else { return None }
  guard page.covered([0, 0, 5, 1]) is Some(hits) else { return None }
  let wanted = [(0, 0), (0, 1), (0, 2)]
  guard @glyphs.check_glyphs(wanted, hits) is Some(result) else { return None }
  Some(result.missing)
}
```

Supply per-line counts and axis-aligned glyph boxes in the extractor's
reading order. Each box uses left, top, right and bottom in the same
coordinate system as the saved rectangles. The right and bottom edges
are exclusive. A glyph covered by several rectangles counts once.

Build one index per page, then call `covered` for each mark. Check the
page identity separately. Both selections must use the same extractor
and whitespace policy. A precise location alone cannot establish that
a revised sentence still supports the reader's original interpretation.

## Review and compare two editions

Two packages help an application present a review without a PDF dependency.

* [inspection/sheet](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/sheet)
  records a separate user decision for each quotation. Check the original
  row IDs before applying a group of decisions.
* [inspection/lens](https://github.com/ElephantLikeCode/PageFerry/tree/main/inspection/lens)
  fits a verified annotation into a page viewport. Render both PDFs with
  annotation painting enabled to check line endings at reading size.
  Compare two opaque RGBA strips of the revised page before and after
  writing to inspect visible changes in a high-contrast view.

See each package's README for a compiled example.

## Run the alignment walkthrough

From the source tree, run

```sh
moon run cmd/walkthrough --target wasm-gc
moon test --target js
moon test --target wasm-gc
```

The walkthrough includes two plausible destinations. The old wording still
appears on page one, under a different service. The matching context on page
two changes 需要 to 无需. The result is `changed`, with the revised clause first.
The program also prints the neighbouring lines that support that choice.

## Use the lower-level alignment API

Add the package to a consumer's `moon.pkg` import block as
`"ElephantLikeCode/page_ferry" @ferry`. See
[the full program](https://github.com/ElephantLikeCode/PageFerry/blob/main/cmd/walkthrough/main.mbt).

```moonbit nocheck
///|
fn inspect_revision(
  before : @ferry.Book,
  after : @ferry.Book,
  mark : @ferry.Span,
) -> @ferry.Verdict? {
  if !before.check() || !after.check() || !before.valid(mark) {
    return None
  }
  Some(@ferry.locate(before, after, mark))
}
```

- Construct each page from searchable text and the offsets of non-empty
  lines. Use the same normalization on both sides. Retain a mapping from
  normalized text to the original glyphs for a visual application.
- A span uses a zero-based physical page index and a half-open UTF-16 range
  on that page. Preserve the original file and check the selected glyphs
  again after converting an output range to PDF coordinates.
- `locate` proposes a position. Even an exact quote can refer to a different
  record. Inspect the verdict, check competing claims with `reconcile`, and
  show edits with `compare_text` before committing a batch.

[API](https://github.com/ElephantLikeCode/PageFerry/blob/main/pkg.generated.mbti)
· [Design](https://github.com/ElephantLikeCode/PageFerry/blob/main/docs/architecture.md)
· [Limitations and evaluation](https://github.com/ElephantLikeCode/PageFerry/blob/main/docs/review05.zh.md)

Apache-2.0. The browser distribution carries separate third-party notices.
