# Unseen paper revisions · field48

Use the first 48 IDs in ascending SHA-256 order on UTF-8
`pageferry-20261227/` plus the upstream record key in the unexamined
sentence_alignment/train.json split of chaojiang06/arXivEdits. This name
refers to the source archive, no models are trained. Assert that none of
the 526 article IDs appeared in the previous 225 pairs. Start at ar225.
No backfill. Report missing second editions, extraction exclusions,
skipped sentences and failures. The archive supplies alignments with
both automatic and human contributions. Build highlights as in the
other arXivEdits tables. They are generated marks, not readers' choices.
Do not copy publication PDFs, texts or file paths into the release.

Keep the same controls for every method, without user prompts. Score
real PDF exports exactly by page, annotation identity and glyph range.
A separate table may accept all first choices, including warnings, for
both PageFerry and Gamma. Keep Zotero PDF Update and MarginCarry reader
outputs, Hypothesis/quote locations, geometric copies and manual
per-page maps clearly labeled. Count execution failures in denominators.
Compute paired differences and CIs by document with the established
6,000 resamples. The original sealed version is PageFerry 0.9.3.
One development successor can be named before the run and must be
frozen before reading these validation results. No tuning on these files.
Use the existing 225 as development data for new methods. Do not replace
the results recorded when each set was first tried.
