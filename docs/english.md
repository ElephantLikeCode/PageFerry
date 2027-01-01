# PageFerry

Move highlights, notes and replies from an annotated PDF to a revision. Both files stay in your browser. You save a separate copy.

**[Open the English reader](https://pageferry.100elephants.top/en/)** · [Three-step walkthrough](https://pageferry.100elephants.top/en/#guide) · [Examples](https://pageferry.100elephants.top/en/#samples) · [Offline edition](https://pageferry.100elephants.top/PageFerry-0.13.0-reader2.zip) · [Study](https://pageferry.100elephants.top/proof/compare.en.html) · [中文](../README.md)

[![Original and revision file selectors, with a guided example beside them](review-0.13.0/home.en.png)](https://pageferry.100elephants.top/en/#guide)

## Your first highlight

Start with [one highlight](https://pageferry.100elephants.top/en/#guide). The words *mean waiting time* are yellow. You attached a note citing 18 minutes. The revised passage still contains those words but now says 12 minutes. Keep 18 to remember the older draft, or change the note in your copy to 12. Download the practice PDF and select the yellow highlight to read your decision.

* **Two PDFs.** Choose the annotated original first, then a revision of the same document. Open the proof. Check both the passage and its context before you choose what to keep. Switch to Compare or Notes for a different view.
* **Many marks.** When the proof offers **Review matches**, open it to check passages, page numbers, notes and bylines. Clear any you want to revisit, then select **Keep**. Undo restores the group. Automatic selection is optional and off by default. Save the copy or your progress before leaving.
* **One PDF.** Use Extract notes to organise passages, comments and replies in page order. Save a Markdown file. English headings leave Chinese names, quotations and comments in their original language.

Try [checking values](https://pageferry.100elephants.top/en/#citations), [distinguishing a review from the author’s quotation in Chinese](https://pageferry.100elephants.top/en/#river) or [checking three bylines after exporting](https://pageferry.100elephants.top/en/#reviewers). You can also open the English [annotated original](../examples/en/harbour-old.pdf) and [revision](../examples/en/harbour-new.pdf) yourself.

## What changed in Reader 2?

[Explore the current comparison](https://pageferry.100elephants.top/proof/compare.en.html?v=0.13.0-r2#reader2) · [Records and recount instructions](review-0.13.0/placement/)

We added 13,460 simulated annotations to 207 new pairs of public revisions. Only 6,628 had independent reference targets. PageFerry used opt-in automatic placement. Gamma used its local default export. Both PDF engines had to agree on the page and glyphs.

| Export | Exact | Off | Held | Exact coverage |
| --- | ---: | ---: | ---: | ---: |
| Previous web reader R1 | 5,266 | 4 | 1,358 | 79.45% |
| Original experiment | 5,288 | 4 | 1,336 | 79.78% |
| **Current reader R2** | **5,297** | **2** | **1,329** | **79.92%** |
| Gamma default | 6,300 | 328 | 0 | 95.05% |

R2 recovered 29 held marks and corrected two punctuation boundaries. It kept every earlier exact match. Eight of those 31 gains came from the 104 pairs reserved until after the reader was frozen. All seven gains on the 19 Chinese papers were in one paper. Gamma placed 1,003 more marks exactly overall, with more deviations.

R2 still differed at a repeated quotation and a comma. Another 6,250 marks had no reliable target. R2 wrote 998 of these. We count 582 editorial changes separately. **Automatic placement remains off by default.** Review quotations, names and similar headings.

## Earlier measurements

The following figures preserve the earlier study in sections 01–05. Keep the two sets separate.

We added synthetic highlights to public documents. Only known targets appear in the table. An exact placement requires the expected page and glyphs. Held marks were left out of the automatic export.

| Dataset and policy | Known | Exact | Off target | Held |
| --- | ---: | ---: | ---: | ---: |
| 216 eLife pairs · PageFerry automatic | 5,153 | 4,333 | 2 | 818 |
| 216 eLife pairs · Gamma default | 5,153 | 5,077 | 76 | 0 |
| 5 Chinese textbook pairs · PageFerry automatic | 1,121 | 1,035 | 0 | 86 |
| 5 Chinese textbook pairs · Gamma default | 1,121 | 901 | 220 | 0 |

Gamma placed 744 more marks correctly on eLife. The frozen measurement build of PageFerry missed two placements among those it wrote. The textbook set uses ten editions of **one book**. Gamma led on the last pair by four. Outside the 1,121 known targets, a further 222 lacked a reliable reference. PageFerry wrote 13 and Gamma wrote 222. These placements are unscored.

A separate check used 751 simulated notes on 398 paper pairs. Of 158 notes citing a changed quantity, the measured reader flagged 120 and missed 38. No alerts were seen on 593 controls. Spelled-out units in 0.13.0 recovered 24 alerts in a separate, targeted set of 96 cases. We did not add those to the paper study. Check important numbers even when there is no alert.

[Compare the tools](https://pageferry.100elephants.top/proof/compare.en.html#placement) · [Data and verification](review-0.13.0/) · [Earlier studies](https://github.com/ElephantLikeCode/PageFerry/blob/v0.12.5/docs/english.md)

## Run locally

The site and offline bundle use Reader 2. The Mooncakes library remains at 0.13.0. The earlier reader is in the [original release](https://github.com/ElephantLikeCode/PageFerry/releases/tag/v0.13.0).

Unzip the entire [offline edition](https://pageferry.100elephants.top/PageFerry-0.13.0-reader2.zip). Open `en/index.html` in desktop Chrome or Edge. No server or account is required.

The standalone [MoonBit library](https://mooncakes.io/docs/ElephantLikeCode/page_ferry) works on text and geometry supplied by a host. PDF.js reads documents in the browser and pdf-lib writes a copy. See the [MoonBit examples](../README.mbt.md) and [build instructions](../CITATION-REVIEW.md).

```sh
moon add ElephantLikeCode/page_ferry@0.13.0
```

## Limits and privacy

Export embedded annotations from your reader first. There is no built-in OCR. Scans, flattened drawings, mathematical notation, columns, repeated text and broken font mappings may need manual review. Some flattened ink can be separated when page backgrounds match.

Keep the originals. Your downloads and progress files may contain private notes and names. Edits retain the original byline, so disclose edits before sharing. Existing attachments and scripts are not sanitised. Use trusted documents only.

AI coding assistance was used during development, including tests, examples and documentation. No model service runs in the reader.

[Apache-2.0](../LICENSE) · [Third-party notices](../THIRD_PARTY_NOTICES.md) · [Components](components.md) · [Contributing](../CONTRIBUTING.md)
