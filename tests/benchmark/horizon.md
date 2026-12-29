# Next 60 blind paper pairs

Keep exactly the next 60 article IDs after field48 in the fixed training
split order of arXivEdits (indices 48–107, ar273..ar332). No replacements.
Existing alignment and highlight rules, dependency checks and evaluation.
Exclude inaccessible papers transparently. Report articles with no
retrievable labels and all failed executions. Do not use this cohort to
design any transfer rule or to select a confidence threshold.

Use the existing 225 only for development. Leave field48 untouched.
Include the established PageFerry 0.9.7 text baseline and at most one
new candidate fixed in advance. Compare with local Gamma in each of the
three modes, the native reader engines PDF Update and MarginCarry, and
Hypothesis position and quote selectors. Test reading-order and review
effects separately. Score exact spans on re-opened PDFs for actual writers.
Compute paired differences via 6,000 document resamples. Never infer
user effort from taking every suggestion. Distinguish this series
from native (human) highlights and report only anonymous numeric
outputs. The incoming article set is public, PDFs remain strictly local.
