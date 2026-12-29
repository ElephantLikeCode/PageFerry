# Contributing to PageFerry

Please report reproducible failures with a small fictional example. Include the
reader edition, browser, operating system, annotation type, expected location,
actual result and whether the exported copy shows the problem. A short
description of layout changes is often enough.

**Keep private PDFs, review logs, exported notes and identity information off
public issues.** File names, embedded attachments, author fields and progress
files can identify people. Do not attach a complete paper, workbook or
confidential draft. If a crash requires a document, first reduce it to a
shareable synthetic fixture.

## Working on the library

- Run `moon check --target js`, then `moon test --target js` and
  `moon test --target wasm-gc`. Add a focused regression test. Cover one
  case where a match should be withheld as well as one that should succeed.
- For public API changes run `moon info --target js` and review the generated
  interface. Run `python tools/check_module.py` to test the actual archive.
- For the reader, follow the [build guide](docs/build.md). Check output
  annotations in another reader. Do not publish a QA entry point.
- Reproduce historical claims with the pinned sources. If output bytes
  change, record a new evaluation and explain the differences. Keep old
  failures and the original scoring criteria.

## Pull requests

Describe the failure or use case, the change, how to repeat the test and
remaining limitations. Note any upstream material and its licence. All
project code is contributed under Apache-2.0. Disclose material AI assistance
and review the submitted changes yourself.
