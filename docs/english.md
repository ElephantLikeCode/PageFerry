# PageFerry

An offline reader for bringing embedded PDF highlights, comments and replies into a new edition. The interface is currently in Chinese. A single local HTML file contains the engine, PDF reader and writer, fonts, character maps and two fictional examples.

## Try the reader

Open `PageFerry.html` in recent desktop Chrome or Edge. No server or account is needed.

1. Choose **看笔记** to open an island field guide. On the second entry, the deadline has changed under one heading. The old sentence still occurs elsewhere. Compare the alternatives.
2. Choose **确认这条** to approve one position. **跳过** skips the item. For a different location use **另找位置** to search or click the first and last character on a page.
3. After choosing both files, optionally tick **自动迁移核对一致的批注** to carry verified matches and review only pending marks. Use **抽查** to sample them or **撤回这批** to return only the automatic choices to the queue. The original **批量确认** action also remains available. Use **导出副本** and **保存 PDF 副本** to download a new PDF. Original files are left alone.
4. On the home screen, open **看改写** to inspect twelve deliberately misleading copies in a second book. The two lines supporting the proposal appear under **看前后文**. Press / to search notes, author names, quoted passages and replies. Batch approval respects the active search and category.

To use your own files, choose your annotated PDF first and the revised one second, check the order and select **开始核对**. The single-PDF tab **单份摘录** searches existing notes and exports a Markdown digest. Portable session files require the same two original PDFs in the same order. Save before reloading. Exports may contain your notes and identity.

The supported mark types are Highlight, Underline, Squiggly, StrikeOut and manually placed Text notes. Some other annotations are recorded only. There is no OCR. A mark flattened into pixels cannot be recovered. Use source files with reliable text layers. Double-check technical layouts, repeated clauses and legally important changes.

Choose **段落** to inspect the highlighted passages, **对照** for a compact text comparison and **整页** to see both full pages. When an old passage is likely to have been removed or several positions tie, review any listed alternatives. The reader leaves the selection empty in those cases.

[Matched review with Gamma PDF](review04.zh.md) · [Release data](review04.json) · [Earlier tool comparison](review03.zh.md) · [One pair of test PDFs](proofs/old.pdf) and [its revision](proofs/new.pdf)

The [large example](../examples/inbox-old.pdf) and its [revision](../examples/inbox-new.pdf) exercise 360 annotations. With auto transfer enabled 308 annotations are ready and 52 need a decision. On a separate public holdout, v0.4 carried 358 of 416 items while v0.3 could batch 321. All 32 actual rewrites were held. A second set of disjoint chapters yielded 361 of 393, up from 320. Across both sets, 719 of 809 were transferred automatically with no observed placement errors. Of Gamma's 741 unflagged placements, 11 were wrong. Full review with known targets brought both tools to 809 correct placements. These are selected examples. Results can differ on other PDFs.

The default view compares the text once. Open **改动总览** to scan annotated passages for changes, page moves and unresolved positions. The overview skips unmarked text. When a passage has grown, compare the original selection to the extended alternative before marking new words.

On the same 32 actual revisions, both tools reached 32 exact placements after review. Gamma exported 3 correctly by default. Correcting only the 18 flagged marks reached 18. Fourteen more mistakes had no warning. PageFerry withheld all 32, with 24 preselected and 8 needing an explicit choice. The Gamma corrections used the known target ranges to model an ideal reviewer. There was no timed human study.

On 256 unchanged excerpts across eight pairs of manuals, Gamma PDF's default export matched all 256, while PageFerry allowed 255 correct batch writes and asked for one separate confirmation. In a purpose-built example where a sentence was reassigned to another group, PageFerry proposed the revision in all twelve cases and required confirmation on each. The example was used during development. Its result is a regression check, not a general accuracy estimate.

## Build and verify

Install MoonBit and Node.js. Run the following from the repository root. No external training data or model is required.

```sh
moon run cmd/walkthrough --target wasm-gc
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
npm run build
npm test
npm run test:ui
python -m pip install -r tests/requirements.txt
npm run test:render
npm run test:editions
npm run test:sections
npm run test:bulk
npm run test:report
```

The reader is `dist/PageFerry.html`. A separate offline companion, `dist/PageFerry-review.html`, includes four interface revisions and two downloadable pairs of fictional documents. Browser tests use a locally installed Chrome, or set `PAGEFERRY_BROWSER=msedge`. Rendering checks must run after UI tests. The separate development corpus is not bundled. See the [test procedure](review04.zh.md), [MoonBit package example](../cmd/walkthrough/main.mbt) and [component licenses](../THIRD_PARTY_NOTICES.md).

The MoonBit library implements lexical alignment, competing-source checks, positional witnesses, geometry, review routing, explanatory diffs and the note inventory. PDF.js and pdf-lib handle PDF decoding, display and serialization. AI coding assistance was used in design, implementation, examples, testing and documentation. The shipped reader does not use a model service.
