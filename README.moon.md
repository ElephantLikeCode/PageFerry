# PageFerry

Find the passage a reader marked in an earlier edition. This MoonBit library
compares text, line boundaries, neighbouring passages and selection geometry.
It returns alternative spans and evidence so the caller can send uncertain
matches to review. All computation runs locally.

The [browser reader](https://github.com/ElephantLikeCode/PageFerry) handles
PDF input, page rendering and export. This package only needs the MoonBit
standard library. A text editor or archive can use the same API without a
PDF engine.

## Run a complete example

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

## Call the library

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
