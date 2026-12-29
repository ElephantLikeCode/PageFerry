# PageFerry

Find an annotation again after a document changes. The selected words can
still be present even though a number, a condition or a negation next to
them has changed. PageFerry returns candidate locations and the evidence
for a human review.

The library and its two command-line examples use only MoonBit and its
standard library. [Try the PDF reader](https://pageferry.100elephants.top/)
for a browser application that uses this library with PDF.js and pdf-lib.
The package itself does not parse or write PDFs.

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

```moonbit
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

```moonbit
fn inspect_revision(before : @ferry.Book, after : @ferry.Book, mark : @ferry.Span) -> @ferry.Verdict? {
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
