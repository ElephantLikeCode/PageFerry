# Existing public selections on real revisions

Use anonymous public selection coordinates from the Hypothesis public
search route with group __world__ and PDF links on arxiv.org. Never
download private or group data. Never preserve the account, actor ID,
annotation body or tags. Read a bounded sample ordered by creation date.
The service may return fewer items than the index count for an offset.
Do not infer what those missing objects contained. Do not redistribute
the selected quotations, the containing PDFs or the capture.

## Freeze before reading any target

Take at most 24 distinct explicitly versioned article links with at least
two distinct quotes and at most 24 different unversioned articles with
at least two. Rank by count of distinct quotes to get measurements on
multiple marks per paper. Break ties by a fixed domain-separated digest.
Exclude earlier arXivEdits articles used by this lab and choose only one
source version per article. Pin the candidate list before visits.
An output may be unavailable for any reason. No replacements.

* Primary. Only URLs carrying an explicit version, using that version
  and a strictly later revision listed by the publisher. Use the last
  listed revision. Authors may have published a recent preprint more
  than once. A URL alone cannot prove what someone saw, so also require
  the selected text to be found unambiguously in the linked version.
* Secondary. For unversioned links, infer a possible source version by
  dates. A selector must have been created at least five UTC days after
  the submission and before the next submission. Exclude selectors
  after the latest and near transitions. Choose the earlier edition
  with the most distinct surviving selectors, breaking ties by lower
  version. These are inferred pairs. Never merge with the primary.
* Preserve all failures. Only retrieve the registered publications from
  arxiv.org with a single connection and a gap of at least 15 seconds.
  Respect other restrictions and cease on 403 or 429. Validate the
  submission history. Record unavailable files and excluded pages.
* Normalize with the same compact Unicode rule used in the other
  paper trials. Do not add text or make up missing words. Require a
  unique quote or a unique quote in the original public context on
  one page. Reconstruct one anonymous highlight per distinct selection,
  verify its glyphs by writing and reopening the PDF. Keep short,
  superscript, repeated, column and line-break failures in attrition.
* Primary geometry. Use a unique exact match of the old selected text
  and 32 normalized characters either side in both versions. Verify
  the boxes read back to the same characters. Secondary geometry allows
  only dropping hyphens at the line ends and keeps the same context.
  Mark all other source selections unknown. Do not count abstention on
  unknowns as success. This tests anchoring, not editorial meaning.
* Preserve previous evaluation modes, time limits and tools including
  location-only comparisons. Evaluate the 0.9.9 and Plate QA images
  separately. Count coverage and offsets, failed executions, and
  placements on unknowns. Report both recorded controls and theoretical
  limits separately. No human review credited. Any subsequent variation
  on the observed corpus must be identified as exploratory.
