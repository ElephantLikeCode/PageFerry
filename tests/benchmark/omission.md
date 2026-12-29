# Missing sentences in published article revisions

Motivation. Existing arXivEdits tests require both a real location in the
source and in the update. This excludes sentences with no destination. A
migration tool can also create false confidence by putting a note on a
similar sentence that survives elsewhere. Measure these actions separately.

Preregister after inspecting the alignment metadata but before testing
the tools on these marks. Use the full 150 test articles and 75 development
articles of Jiang et al. (2022), only the first two versions. This is a new
selection of highlights on existing papers, not a fresh set of authors.
Source https://github.com/chaojiang06/arXivEdits . Use only the original
PDFs from each earlier acquisition. Keep unavailability and all exclusions.
Do not redistribute PDF bytes, comment bodies, article titles or excerpts.

There were 138 potential omissions in 57 papers in the metadata screen.
Start with a complete sentence (24 or more alphanumeric characters, no
placeholder for a formula or reference), not skipped, without an alignment
in the new version and absent from the new version's concatenated sentence
list after removing whitespace and case. Require both flanking sentences to
have one-to-one links to adjacent sentences in the revised sequence. Look
past any contiguous run of unlinked and unskipped sentences.

Admit the highlight only if the old phrase is a unique glyph interval with a
successful geometry round trip. Require the absence of the original phrase
in the revised PDF's extracted text, also ignoring line-end hyphens, spaces,
case and page boundaries. Find and check all four flanking locations with
the same independent extraction software. They must be in the claimed
order with the gap on the expected side. Record ranges with no letters
or numbers between the revised flanks as closed, others as unlinked.
Keep even those that do not have clean flanking geometry in a separate
missing-quote stratum when their source and absence can be established.
Keep the full exclusion funnel. If two selections overlap, use source
reading order with the first taking precedence.

In each eligible file also attempt each distinct, adjacent aligned flanking
sentence as a positive control (unaltered and rewritten), using the same
text, geometry and order checks. Deduplicate controls shared by multiple
missing sentences. Keep these controls out of main paper totals. Record
all outcomes even in files where no control can be verified.

The first statistic for omissions is how often a location is provided
despite a missing old sentence. This is not proof of plain error or lack
of semantic equivalence. Deletions, mergers, revised explanations and
upstream omissions can all cause this pattern. Report by strength of
evidence. A prediction is a write only in an automatic export. For controls
report exact and misplaced output, failure, missing geometry and abstention.
Use versions and modes fixed in omission_trial.py, including the selector-only
baselines and the two implementations of MarginCarry. Compare the output of
PageFerry 0.8.3 with 0.5.8. Distinguish suggested positions from actual
written geometry, and default actions from review.
