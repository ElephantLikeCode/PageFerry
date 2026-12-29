# Before examining the second test set

The first freeze and every original score will stay in the record.
The ongoing test on our pre-existing English and Chinese examples found a
regression in 0.5.7. It confused the order of the two named sections in
tests/sections.py, and repeated neutral draft labels in tests/editions.py.
We made a limited correction in 0.5.8 based only on those exercises.
A proposed change must satisfy the ordinary automatic conditions first.
The veto can now be lifted in either of the following situations.

* Both named sections swap places, each has one occurrence per page,
  and the passage from the same last section name through the marked
  characters is unchanged.
* A neutral draft or edition line recurs at least four times and on
  at least two thirds of second lines with its script in each file,
  below an unchanged title and followed by the same heading. The script
  condition addresses false rejection in bilingual handbooks.

The first 0.5.8 draft with no script grouping failed the bilingual exercise.
It was never applied to the new examples. It will not be used for scores.
We add the corrected 0.5.8 build to the frozen plan, reporting both 0.5.7
and 0.5.8, even on a tie or loss, without running either on the new set
before this second seal. Use the latter as the reference column for paired
contrasts. The code that defines eligibility, scoring, and baselines is
unchanged. No test PDF of indices 36–83 was inspected to make this change.
The JSON receipts track both versions, plus the original protocol.
The receipts are local integrity records, not a trusted timestamp service.
