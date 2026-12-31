# PageFerry

**[Try PageFerry in your browser](https://pageferry.100elephants.top/)** · Choose **试读这篇论文** to compare two revisions of a sample paper. No installation or account is required. PDF files stay in your browser.

PageFerry brings embedded PDF highlights, comments and replies into a new edition. The interface is in Chinese. An offline version is also available.

## Review three notes in 0.12.5

[Open the map drawer](https://pageferry.100elephants.top/#maps). A loan is
now refused, *inventory* has merely reflowed, and 18 has changed to 81.
Try 稍后, 选入, then 核对差异 → 稍后. Confirm the list and export a copy.
Only the second highlight should remain. [Inspect the groups](https://pageferry.100elephants.top/#maps-index)
to see why matching words do not establish that a note still applies.

[Study and individual records](https://pageferry.100elephants.top/evidence.html)
· [Methods](review-0.12.5/) · [CSV](review-0.12.5/marks.csv)

For 5,979 synthetic annotations on 227 real revision pairs, a scripted
review of two groups selected 295 of 711 suggestions. Of these 295,
189 matched the reference and 106 lacked a definitive reference.
The 416 deferred suggestions included 54 correct matches and 126
changed quotations. No human timing was measured. The automatic output
is unchanged from 0.12.4. Full-text sampling reuses the same journals.

In a checkout use the [recorded toolchain](build.md), install the locked
npm dependencies and run `npm run build:reader`. Open
`dist/PageFerry-Check.html`. To recount the records with Python alone,
run `python tools/check_review.py`. The downloadable reader opens as
`index.html` after extraction.

The PDF pairs behind the example buttons are synthetic. For a real
document, select both files and check the order before starting.

For text alone, run `moon run cmd/quote --target wasm-gc` from the repository root. The [MoonBit API](../README.mbt.md) returns offsets into your original strings, alternative locations and nearby changes. No browser or PDF engine is required.

**[Download Desk and Practice](https://github.com/ElephantLikeCode/PageFerry/releases/download/desk-0.9.9/PageFerry-Desk.zip)** · [MoonBit library](../README.mbt.md) · [Source and tests](../README.md)

## Inspect the saved ink

In the [three-word exercise](https://pageferry.100elephants.top/#proofs),
pick 选入 for the first two and 稍后 for the last. Confirm your choices.
Choose 导出副本 → 预览写入后的 PDF → 逐条对读. The first mark wraps after
*manu-* in the old PDF and fits on a single line in the revised one.
On the revised side, 写入前 and 写入后 show the same crop before and
after writing. 看变化 highlights visible changes in blue, including
any nearby marks. The comparison is local. Only the actual annotations
are saved. Use the whole-page view for multi-page marks and drawings.

In the [lighthouse letters](https://pageferry.100elephants.top/#letters),
select 对照标题原页. The identical passage on page four appears under a
different heading on page two. A reply can quote the whole review.

## When the quotation keeps the old reading

[Compare a field note and an author response](https://pageferry.100elephants.top/#tidelog).
The old selection *north-facing* appears twice in the revision. The next sentence
on page one now says **18 cm**. The quotation on page two still says **12 cm**.
The three excerpts highlight the selection in yellow and underline the nearest
differences on either side. Close the panel and choose **看后一句** to inspect the
two readings. **改动总览 → 核对出处** lists possible changes in the surrounding
headings. Opening a comparison will not accept a candidate or modify a note.

In a [separate check against the publisher's XML](folio/origins.zh.md), we found
52 of the 54 revised text references that crossed from a public review into a
response only within quotations in the response. The other two also appeared in
the review. These are section labels, not evidence of what the reader intended.
The web app processes PDFs locally and does not fetch XML.

## Two line breaks, two decisions

Open the [logbook](https://pageferry.100elephants.top/#logbook).
A four-page draft has become a five-page revision. Both instances of
*field-survey* now fit on one line. Choose 抽查 to inspect the mark on
page two. Only the page count changed. Choose 回到待办 to see the other
entry. Its heading changed from *Checking the dates* to *Checking the
readings*. The original note concerns dates only. Without confirmation
the exported copy contains just the highlight on page two.

On an earlier set of 72 eLife papers, testing [single marked words](https://pageferry.100elephants.top/evidence-0.11.html#single)
and [ordinary highlights](https://pageferry.100elephants.top/evidence-0.11.html#ordinary)
separately lets you check the trade-off between writing fewer marks and
placing more of them incorrectly. The source papers are real revisions.
The annotations are simulated. [Protocol and limitations](folio/counters.zh.md)
cover both tasks, including results when every first suggestion is used.

The [next independent eLife sample](folio/leaves.zh.md) uses 72
different papers. Both readers were frozen before selection. On the
[669 marked words](https://pageferry.100elephants.top/evidence-0.11.html#leafWords),
that reader aligned 391 automatically and held 278 for review.
Gamma PDF placed more words exactly (542), with 126 offsets and one
omission. Accepting all first choices in PageFerry produced 667 exact
placements and two offsets. It also moved 16 marks from reviews into
author responses. Matching the text can miss a change in speaker.

## Review a revision with Folio

[Compare two occurrences of the same quote](https://pageferry.100elephants.top/#reply)
or [review three line breaks](https://pageferry.100elephants.top/#slips). Both use fictional papers.
The [offline Folio ZIP](https://pageferry.100elephants.top/PageFerry-Folio.zip) includes
the reader and an independent results browser. Open index.html after extracting it.
[Reopened PDFs](folio/reader.zh.md) separate exact placements, partial or shifted highlights,
deferred notes and assisted recovery. Measurements use generated annotations in real papers.

In a downstream MoonBit application, the new [proofread package](../proofread/README.md)
can map a line-broken quotation back to the original UTF-16 range. Install it with
`moon add ElephantLikeCode/page_ferry@0.12.5`.

[Compare two figure captions](https://pageferry.100elephants.top/#panels).
Choose 改动总览 → 段落重复, open the result and click 对读 2 处.
Both captions say *tide line*. The original note belongs to the east pier
(A). The MoonBit function `repeated_passages` shows how much text matches
on each side and preserves the order of the alternatives. Viewing an
automatic transfer leaves it in place. Click 退回这条 to review it again.
The [new results](folio/revisions.zh.md) and [explorer](https://pageferry.100elephants.top/evidence-0.11.html#current)
include disagreements between independent location rules. A confirmed
location still needs a reader to verify the meaning of the annotation.

[Check a short formula on the original page](https://pageferry.100elephants.top/#formula).
Both crops show N² + t. Check the pier mentioned in the note against
the station in the new paper. For eligible short selections, choose
另找位置 → 对照旧框 to compare the two crops. Previewing a rectangle
and choosing a new position still leave the mark pending. Confirm it
only if the notation, page and meaning agree.

## Desk 0.9.9 and earlier experiments

Open **PageFerry-Desk.html** to use this stable reader. The ordinary PDF
name is retained. At export, the unchecked **让 Zotero 也能读到署名和标签** option
allows a separate Zotero author and tag list in the PDF. These fields can reveal
additional names and categories when you share the file. Reopen the copy before
importing it. PageFerry has no access to the library or the Zotero database.
If necessary, [export a PDF with embedded annotations](https://www.zotero.org/support/kb/annotations_in_database) from the original reader first.

The separate reports below can be generated from the source checkout. The
download ZIP contains only Desk, Practice, instructions, checksums and licenses.

Use **PageFerry-Workload.html** to compare equal numbers of decisions across
nine cohorts. Each simulated reader knows the correct answer to the reviewed
items with a reference. The exercise does not measure time or human accuracy.
The Series, Annual and Pages builds are experiments. The small gains on some
annual publications did not hold across volumes. Desk was the stable reader for those comparisons.

Use **PageFerry-Compare.html** for a task-based view and **PageFerry-results.html**
for full records. PageFerry-Practice.html uses a single PDF to generate controlled
changes. Desk and Practice share the Proof matching and export code. The
original PageFerry.html is the 0.9.9 control. Each build keeps its own results.

* **No files needed.** Choose 试迁移 360 条 to run a fictional handover. Review item 294. The same phrase still appears at the same station, but the retention period has changed from 30 to 90 days.
* **Reader-selected passages.** In 15 more arXiv revisions, 25 of 44 reconstructed public selections had a unique target under the reference rule. Gamma placed all 25 exactly even after filtering warnings. Proof placed 20 automatically. The first suggestions for the other five could be confirmed. An additional 19 uncertain cases are outside the score.
* **Manuals.** In 13 pairs of Chinese-language manuals, 995 generated marks had unique original-text targets. The 0.9.9 automatic run matched 840 exactly, with zero observed deviations. Unflagged Gamma matched 598 exactly with two deviations. The Hypothesis locator matched 984 with 11 deviations. It supplied ranges only.
* **Round trip.** With the Zotero document worker and three synthetic notebooks reduced in scale, the Guard edition with optional fields kept all 288 expected imports complete. Cloner content alignment kept 252. This checks the pinned upstream module outside a desktop library. It does not test synchronization.
* **Review load.** On 941 simulated marks across 40 separate paper pairs, 0.9.9 required checking 400 cases, while Gamma flagged or omitted 246. Given every right location, both tools reached 941 through full review. The scripts replaced 58 and 86 first proposals respectively. No human timing claims follow.

See [the methods and counterexamples in Chinese](review05.zh.md) and [the English benchmark instructions](../tests/benchmark/README.md).

## Try the reader

Open `PageFerry-Desk.html` in recent desktop Chrome or Edge. No server or account is needed.

1. Choose **看笔记** to open an island field guide. On the second entry, the deadline has changed under one heading. The old sentence still occurs elsewhere. Compare the alternatives.
2. Choose **确认这条** to approve one position. **跳过** skips the item. For a different location use **另找位置** to search or click the first and last character on a page.
3. After choosing both files, optionally tick **自动迁移核对一致的批注** to carry verified matches and review only pending marks. Use **抽查** to sample them or **撤回这批** to return only the automatic choices to the queue. The original **批量确认** action also remains available. Use **导出副本** and **保存 PDF 副本** to download a new PDF. Original files are left alone.
4. On the home screen, open **看改写** to inspect twelve deliberately misleading copies in a second book. The two lines supporting the proposal appear under **看前后文**. Press / to search notes, author names, quoted passages and replies. Batch approval respects the active search and category.
5. Choose **看跨页** to follow one mark across a new table and a page break. Check both ends. **分段框选** selects separate areas and **接下一页** continues on the following page. The original note appears only with the first part.
6. Choose **看手写** to see a chart with an arrow, a circle and handwritten lettering. Ink and supported drawings move in groups when the underlying page can be verified. For a blank or repeated background, confirm its page or skip the group.

To use your own files, choose your annotated PDF first and the revised one second, check the order and select **开始核对**. The single-PDF tab **单份摘录** searches existing notes and exports a Markdown digest. Portable session files require the same two original PDFs in the same order. Save before reloading. Exports may contain your notes and identity.

Supported items include Highlight, Underline, Squiggly, StrikeOut, manually placed Text notes, and selected Ink, Line, Circle, Square, Polygon and PolyLine objects. A verified, uniformly reduced page can also carry some FreeText boxes with scaled font sizes. Complex appearances, stamps and other objects may only appear in the inventory. With signature markers, the app offers an XFDF file for text marks, notes and replies and leaves the target untouched. Recheck import in your reader. There is no OCR. Marks flattened into a page cannot be recovered as annotations. Verify technical layouts, repeated clauses and dates.

Choose **段落** to inspect the highlighted passages, **对照** for a compact text comparison and **整页** to see both full pages. When an old passage is likely to have been removed or several positions tie, review any listed alternatives. The reader leaves the selection empty in those cases.

[Current study](review05.zh.md) · [Audit data](review05.json) · [Reproduce a pair](../tests/benchmark/README.md) · [Earlier comparison](review04.zh.md)

The [large example](../examples/inbox-old.pdf) and its [revision](../examples/inbox-new.pdf) exercise 360 annotations. With auto transfer enabled 310 annotations are ready and 50 need a decision. On a separate public holdout, v0.4 carried 358 of 416 items while v0.3 could batch 321. All 32 actual rewrites were held. A second set of disjoint chapters yielded 361 of 393, up from 320. Across both sets, 719 of 809 were transferred automatically with no observed placement errors. Of Gamma's 741 unflagged placements, 11 were wrong. Full review with known targets brought both tools to 809 correct placements. These are selected examples. Results can differ on other PDFs.

The default view compares the text once. Open **改动总览** to scan annotated passages for changes, page moves and unresolved positions. The overview skips unmarked text. When a passage has grown, compare the original selection to the extended alternative before marking new words.

### Earlier paired studies

On the same 32 actual revisions, both tools reached 32 exact placements after review. Gamma exported 3 correctly by default. Correcting only the 18 flagged marks reached 18. Fourteen more mistakes had no warning. PageFerry withheld all 32, with 24 preselected and 8 needing an explicit choice. The Gamma corrections used the known target ranges to model an ideal reviewer. There was no timed human study.

On 256 unchanged excerpts across eight pairs of manuals, Gamma PDF's default export matched all 256, while PageFerry allowed 255 correct batch writes and asked for one separate confirmation. In a purpose-built example where a sentence was reassigned to another group, PageFerry proposed the revision in all twelve cases and required confirmation on each. The example was used during development. Its result is a regression check, not a general accuracy estimate.

## Historical Desk builds and tests

Install MoonBit and Node.js. Run the following from the repository root. No external training data or model is required.

```sh
moon run cmd/walkthrough --target wasm-gc
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
npm run build
node tools/pack.mjs --qa
python tools/experiments.py
node tools/reader.mjs
node tools/zotero.mjs
node tools/print.mjs
node tools/plate.mjs
node tools/guard.mjs
node tools/letters.mjs
node tools/proof.mjs
node tools/desk.mjs
node tools/series.mjs
node tools/annual.mjs
node tools/pages.mjs
node tools/trybook/pack.mjs
node tools/trybook/verify.mjs --proof
node tools/trybook/verify.mjs --annual
node tools/trybook/verify.mjs --pages
node tools/results.mjs
node tools/brief.mjs
node tools/workload.mjs
npm test
npm run test:ui
python -m pip install -r tests/requirements.txt
npm run test:render
npm run test:editions
npm run test:sections
npm run test:bulk
npm run test:report
npm run test:passage
npm run test:areas
npm run test:sheets
npm run test:results
node tests/proof.mjs --desk --sample
python tests/inbox_check.py qa/desk-ui-sample/inbox1360.pdf qa/desk-ui-sample/inbox375.pdf
node tests/brief.mjs
```

The stable 0.9.9 reader is `dist/PageFerry-Desk.html`. Its offline comparison runs locally in `dist/PageFerry-results.html`. Use the menu to change documents and the matching criterion. `dist/PageFerry-review.html` is an earlier study. Browser tests use a locally installed Chrome, or set `PAGEFERRY_BROWSER=msedge`. Rendering checks must run after UI tests. The separate development corpus is not bundled. See the [test procedure](review04.zh.md), [MoonBit package example](../cmd/walkthrough/main.mbt) and [component licenses](../THIRD_PARTY_NOTICES.md).

The MoonBit library implements lexical alignment, competing-source checks, positional witnesses, geometry, review routing, explanatory diffs and the note inventory. PDF.js and pdf-lib handle PDF decoding, display and serialization. AI coding assistance was used in design, implementation, examples, testing and documentation. The shipped reader does not use a model service.
