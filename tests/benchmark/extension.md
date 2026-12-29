# Additional transfer test on the arXivEdits development split

Use the complete upstream dev.json for sentence alignment (75 works).
These are additional papers, not the "dev" pilot, which was taken
from the beginning of the separate upstream test.json. Verify disjoint
identifiers and byte digests. No backfill, ranking or filtering on
results. Retain the public file retrieval failures, missing papers,
papers without usable marks and all failed methods in the audit record.
Use serial, spaced requests on the arXiv export host, the existing
size limit and the stop-on-throttling rule. Do not publish articles,
extracted sentences, comments or full PDF files.

Use the same locked gold.py generator and grade.py geometric scorer as
for the test publication, with case keys 150 through 224. Score all
unambiguous externally linked unchanged sentences, fragments and
revisions that meet its conditions. Compare an initial reference,
an existing product and a new candidate (if applicable), and the
same automatic and first-choice modes of Gamma, Cloner, maforn,
Zotero PDF Update, MarginCarry, Hypothesis and pdfanno. Record the
build hashes and method list before any results can be examined.
Preserve default and filtered output, count unavailable results and
abstentions independently. If the candidate is revised after scoring,
that follow-up is exploratory and must not replace this record.

Primary comparison is exact and misplaced automatic transfers per
eligible selection. Also report scores by stratum, equal weighting by
paper and paired 95% intervals by resampling whole papers. Do not pool
the edited versions of the same mark, count a proposed location as a
confirmed one, or infer equivalence from an interval covering zero.
Results are descriptive of the tested versions and paper selection.
The original authors' use of the term "dev" is retained in the docs.
Source https://github.com/chaojiang06/arXivEdits (Jiang et al., EMNLP 2022).
