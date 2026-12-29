# Replaying the public evaluation

Start with the [Chinese field guide](../../docs/review05.zh.md) and the
[main aggregate](../../docs/review05.json). Run all commands from the
**PageFerry source root**. This directory contains evaluation code, not a
PDF corpus. The application needs none of the research dependencies.

## One paper, from the two published PDFs to the exported annotation

The small replay uses the QA build of **0.5.8**, installed Chrome and
Playwright, Python 3.12 and PyMuPDF 1.26.5. It does not need any other
annotation app, Docker, an account or a private library. The instructions
rebuild the recorded version from source. The QA and portable builds share a matching engine and writer.
Only the former exposes programmatic test hooks. Use a trusted source tree.

```sh
python tests/benchmark/edition.py 0.5.8
cd local/edition-0.5.8
npm ci --omit=optional --ignore-scripts --no-audit --no-fund
moon build --target js --release
node tools/pack.mjs
node tools/pack.mjs --qa
cd ../..
python tests/benchmark/edition.py 0.5.8 --verify
python -m pip install -r tests/requirements.txt
python tests/benchmark/reproduce.py ar36 --manifest
```

Historical replay uses the recorded module manifest in
[`fixtures`](fixtures/moon.mod.0.9.9.txt). The public module now points to
a separate library guide. Its metadata must not change the study receipts.
Every historical source and both outputs are checked against the original
digests. See the [build notes](../../docs/build.md) for the tested toolchain.

The last command just prints the three required names, URLs and SHA-256
hashes. Put matching copies in one folder and run one of the following.
The first form uses no network. Only use the second when allowed to obtain
the documents from the original sources. Observe their terms and limits.

```sh
python tests/benchmark/reproduce.py ar36 --offline path/to/files
python tests/benchmark/reproduce.py ar36 --download
```

The two commands are alternatives. The runner will not overwrite a
previous trial for that ID. Each printed filename matters, including the
legacy arXiv category prefix. A binary change in an upstream file stops
the replay. Reuse the exact archived bytes if available. No input PDF is
redistributed. The tested source article is
[cond-mat/0602186](https://arxiv.org/abs/cond-mat/0602186). The alignment
file is pinned to [arXivEdits](https://github.com/chaojiang06/arXivEdits/tree/113913d68522c1c8428d8e191d5c9bed633da6ce).

A replay checks the input hashes, paper selection and reference ranges,
constructs synthetic source highlights on the paper, submits the two
PDFs to the offline **local** browser process, reopens the produced PDF
with a different reader, checks page and glyph positions, checks comment
tokens and compares the results with [paper-index.json](paper-index.json).
The source and target PDFs are the only document inputs to the matcher.
A successful `ar36` replay produced 19 exact transfers and 1 withheld
mark out of 20. Files live under `local/public-replay/`. Use another clean
copy of the project to regenerate an already tested ID. No publication
or upload is involved. The full index includes zero-eligible paper pairs.

## Audit a results package without a browser

```sh
python tests/benchmark/check_data.py dist/PageFerry-data.zip
```

If using only the data ZIP, extract all five Python files at its root next to the archive and run `python check_data.py PageFerry-data.zip`. This uses the Python standard library. It checks the ledger hashes, joins
rows on group, document and annotation, verifies agreement on the expected
target and totals by method, and checks the paired differences shown in
the report. It does not recompute geometry or prove that the reference
itself is correct. The paper replay above does check per-glyph placement.
The separate GCC ledgers are supplementary, never pooled with the original
confirmation. The stored receipts document local file integrity and order.
They provide no external time attestation.

## What is in the benchmark

| Files | Purpose |
| --- | --- |
| [protocol](protocol.md), [confirmation](confirmation.md), [amendment](amendment.md), `confirm.py`, `receipt58.py` | Original selection and two pre-run build receipts. The second included a regression fix based on pre-existing bilingual tests. Both outcomes are kept. |
| `fetch.py`, `gold.py`, `crosspaper.py` | Deterministic paper order, reference generation, round trips and separate adjacent-page cases. No private collection. |
| `tex.py`, `manuals.py`, `deb*.py`, `py*.py`, `forms.py` | Real manual and form editions. Refer to [short](short-plan.md), [Python](python-plan.md) and [forms](form-plan.md) for sampling differences. |
| `qasper*.py`, `qa_attrition.py`, `hard*.py` | Load human-selected answer spans, account for exclusions and inspect a smaller exploratory subset. Reader intent for a new revision is unknown. |
| `moz*.py`, `shape_eval.py`, `by_page.*` | Embedded annotation fixtures and a separate run with page correspondence supplied. |
| `rival.py`, `semantic_check.py`, `verify_semantic.py` | External test labels and a secondary context audit. The original labels remain visible. |
| `manual_extra.py`, `manual_last.py`, `ledger_extra.py` | [GCC supplement](manual-study.md) with the same short-selection sampler, plus a separate exploratory build comparison. |
| `run.py`, `match.mjs`, `zotero_engine.*`, `margin_source.py`, `proposals.mjs` | Offline adapters for marks, outputs and suggestions. See the interface limitations below. |
| `grade.py`, `pdfanno_text.py`, `ReadXFDF.java`, `form_check.py` | Independent geometry check, alternate text coverage, XML and PDFBox readback, integrity checks. |
| `cross_eval.py`, `split_options.py`, `reader_sensitivity.py` | Per-page selection sets, multiple-part decisions, import and boundary sensitivity. The extra manual two-part option is reported explicitly. |
| `ideal.py`, `perfect_parts.*`, `../gamma_review.py` | Give the answer to both workflows **after** the ordinary comparison. Check corrected exports, without estimating human speed. |
| [capacity](capacity.md), `capacity*.py`, `capacity.mjs`, `long.py` | Separate complete-book workload, memory guard, long-run reruns and preservation checks. |
| `ledger_full.py`, `publish.py` | Aggregate the entire lab and prepare anonymized output. These require the frozen historical build files and outputs. `ledger58.py` is the sealed copy. A missing QA filename in its list of files to hash is added in `ledger_full.py`. Counters and scoring are unchanged. |

## Optional adapters for a locally staged public pair

Only the first two checks in this guide are self-contained. The research
scripts are provided for inspection and selective reruns. Rebuilding the
whole lab requires other programs, their licensed inputs, the historical
builds, observation records and several hours. There is no catch-all
downloader. Use a clean directory, respect source licenses and service
limits, and never place personal files into the public study tree.

* In the project root set `PYTHONPATH` to include the absolute paths to
  `tests` and `tests/benchmark`. Use the platform path separator. Set
  `PF_LAB` to the absolute path to `local/public-replay` to work with the
  paper reproduced above. The historic lab instead uses
  `local/round05`. Allowlisted groups require an input lock, a non-personal
  flag and known checksums. They are not an authorization to share files.
* `PF_TOOLS` contains independent checkouts in `src/cloner`,
  `src/pdfanno`, `src/zupdate` and `src/margin`, plus optional Python
  packages in `deps`. `PF_MAFORN` points at the external `main.py`.
  Install the checked-out programs' dependencies in a separate environment.
  NumPy is needed for the document bootstrap, psutil for the large-book
  process guard, JDK 21 and PDFBox 3.0.8 for a second XFDF readback.
  The exact revisions for the research tools are in the JSON result.
* `PF_TEST` points at a compatible QA HTML file, by default
  `qa/test.html`. Set `PAGEFERRY_BROWSER` to `msedge` to use Edge where
  supported. Do not publish the QA file as a portable reader.
* The Gamma adapter uses a guest project on the dedicated **loopback**
  service at `http://127.0.0.1:19041`. It sends public test copies there.
  It must not be pointed at an external instance. The test intentionally
  stops on a rate-limit response. Preserve failed receipts and observe the
  service's waiting period before any retry. The offline application
  itself has no connection to Gamma.
* The two Zotero adapters call the original proposal code with reconstructed
  source annotations, not a live profile. The reader modules used here came
  from [Zotero 11.0](https://download.zotero.org/client/release/11.0/Zotero-11.0_linux-x86_64.tar.xz).
  Reproduce that release explicitly. `zotero_reader.py` records the original
  current-release retrieval, and the upstream redirect can change. Place
  the build in the PDF Update test scaffold as described in that script.
  Neither adapter writes to the user's library. MarginCarry was also run
  separately with PyMuPDF character boxes. Its alternative output is a
  sensitivity check, not the plugin's shipping behavior.

Examples after staging the chosen pair and setting up the relevant external
programs individually. Each matcher receives only the two input files and
the minimal source metadata needed to identify the marks. The scorer reads
the answer file separately.

```sh
python tests/benchmark/run.py pf058 confirm ar36
python tests/benchmark/grade.py confirm pf058
python tests/benchmark/run.py cloner,fixed,maforn,margin,pdfanno confirm ar36
python tests/benchmark/zotero_engine.py confirm ar36
python tests/benchmark/run.py gamma confirm ar36
python tests/benchmark/grade.py confirm cloner,fixed,maforn,margin,pdfanno,zotero,margin11,gamma
python tests/benchmark/pdfanno_text.py confirm
```

The Cloner positional control leaves automatic page alignment off. Cloner
uses replacement only on generated targets known to have no annotations.
The separate supplied-page run reveals an important strength on unchanged
page surfaces. The three Gamma views are default export, unchanged rows
with no caution, and forcing every proposed range. A recommendation, a
manually available candidate and a written PDF are distinct outcomes.

## How to read the records

`results.csv` uses an anonymized marker ID such as `ar36/case-0001`.
The locator is a page and a digest of the ordered non-space glyph indices.
A positive requires both a page and a reference interval. Full recovery
requires all expected glyphs and no extras. The overlap column tests a
glyph-set F1 score of at least 0.90. A missing result or abstention scores
zero recovery. It does not count as a wrong placement. A marker without
geometry stays distinct from a verified selection. A one-to-many or
deleted control has no unique location. In that arm we count any placement
and indicate whether it hit one of the copies. Do not turn a warning into
an automatic write. Page correspondence given to a tool is identified
separately.

No one should infer production reliability from a zero in a table.
The material includes highly correlated manual editions, repeated source
selections, synthetic controls, machine-aligned passages and small
subgroups. Never pool control and revision rows. The [report](../../docs/review05.zh.md)
identifies the limitations, sensitivity checks and known counterexamples.

## Annual editions and the Desk export check

The three cohorts are described in [volumes](volumes.md), [editions](editions.md)
and [continuation](continuation.md). These use matched PDFs and XML from
[GovInfo](https://www.govinfo.gov/help/cfr). The PDF inputs to transfer tools
are excerpts, with markup added by a sampler. Group by volume before comparing
tools. Do not count separate configurations, decoders or windows as independent
books. The serial and continuation builds are experimental. Neither cleared
its release conditions.

For an independent rerun, use an empty copy of the lab and a new ledger.
The registrations contain identifiers of the original builds and prerequisites
and will reject other inputs. Keep the reference scripts and the frozen data
intact. The adapters need the directory layout and local dependencies described
above. These scripts document the acquisition and evaluation chain, not a
one-command download. In particular, a Gamma service and separate checkouts of
the readers are required to rerun their arms. A missing service is not an
abstention.

1. Inspect `cfr_census.py` and the three source lists in `cfr_source.py`,
   `edition_source.py` and `continuation_source.py`. Verify the PDF and XML
   digests. Keep the version years, windows, order and discarded windows.
2. `annual_stage.py` prepares the first cohort. `annual_trial.py` controls
   registration, the per-method jobs and the final ledger. `annual_decode.py`,
   `annual_ref.py` and `annual_recheck.py` document the separate readback.
3. `edition_plan.py` generates the second set of scripts from the first.
   Its unamended stage stopped on coincident marks in ec31 before running
   methods. `amend_editions.py` (prepare, seal, readers) generates the checked
   versions. All members of collisions were removed, without replacements.
   `span_follow.py` (lock, readers) generates the final scripts. Run each
   generated stage and trial in its own directory with the corresponding
   PF_LAB. See the recorded dependencies and hashes before executing them.
4. `pages_check.py`, `designators.py` and `annual_delay.py` are supplementary
   checks. They do not overwrite a previous outcome. Keep both definitions of
   a renumbered passage. For the longer time limit retain timeouts as such.
5. For the actual application, prepare the three log inputs in `plate_packets.py`
   and the original Zotero document worker checkout. From the project directory
   run `node local/round05/desk_packets.mjs` then set PF_PRINT_ARM to fresh
   and run `python local/round05/desk_packets.py`. They verify the original
   roster and downloads. The latter reuses `plate_review.py` and `print_score.py`.
   Do not count two viewport widths as twice as many examples.
6. For the two existing cohorts run the matching pairs of scripts
   `desk_fixtures.mjs` / `desk_fixtures.py` and `desk_renewed.mjs` /
   `desk_renewed.py` with the Zotero study and print holdout already prepared.
   Set PF_PRINT_ARM to fresh for the latter. These use the original
   `zotero_score.py` and `print_score.py` coordinate and field criteria.
   The checkbox on z06 was absent because there were no applicable fields.
