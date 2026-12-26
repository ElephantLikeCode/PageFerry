# PageFerry

An offline reader for bringing embedded PDF highlights, comments and replies into a new edition. The interface is currently in Chinese. A single local HTML file contains the engine, PDF reader and writer, fonts, character maps and two fictional examples.

## Try the reader

Open `PageFerry.html` in recent desktop Chrome or Edge. No server or account is needed.

1. Choose **先试试示例** to open an island field guide. On the second entry, the deadline has changed under one heading. The old sentence still occurs elsewhere. Compare the alternatives.
2. Choose **确认这条** to approve one position. **跳过** skips the item. For a different location use **另找位置** to search or click the first and last character on a page.
3. Only eligible, unchanged items may be approved in a batch (**批量确认**). Use **导出副本** and **保存 PDF 副本** to download a new PDF. Original files are left alone.
4. From the home screen help menu (**使用说明**), open **打开跨页对照示例** to inspect twelve deliberately misleading copies in a second book. Expand **查看两处定位依据** to see the two lines supporting the proposed location.

To use your own files, choose your annotated PDF on the left, the revised one on the right and select **开始核对**. With just the left file, **查看旧版批注** searches existing notes and exports a Markdown digest. Portable session files require the same two original PDFs in the same order. Save before reloading. Exports may contain your notes and identity.

The supported mark types are Highlight, Underline, Squiggly, StrikeOut and manually placed Text notes. Some other annotations are recorded only. There is no OCR. A mark flattened into pixels cannot be recovered. Use source files with reliable text layers. Double-check technical layouts, repeated clauses and legally important changes.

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
```

The reader is `dist/PageFerry.html`. Browser tests use a locally installed Chrome, or set `PAGEFERRY_BROWSER=msedge`. Rendering checks must run after UI tests. The separate development corpus is not bundled. See the [test procedure](verification.md), [MoonBit package example](../cmd/walkthrough/main.mbt) and [component licenses](../THIRD_PARTY_NOTICES.md).

The MoonBit library implements lexical alignment, competing-source checks, positional witnesses, geometry, review routing, explanatory diffs and the note inventory. PDF.js and pdf-lib handle PDF decoding, display and serialization. AI coding assistance was used in design, implementation, examples, testing and documentation. The shipped reader does not use a model service.
