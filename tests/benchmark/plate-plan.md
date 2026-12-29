# Fresh controls after the edge and scan pilots

Lock the hashes of the facilitator, grader, application, QA adapter and all
generated inputs before running any of the tools. Each of the charts in
this panel has a new seed. Four marks per page, six pages per document.
Use a single chart family in three encodings. They are related synthetic
controls, not independent readers. The output is an actual PDF for each
non-empty result. The comparison uses no application that can only locate
a text quote. No page hints go into any tool.

* Primary test A. Randomly reorder, add a cover and place each chart
  unchanged inside one clipped, uniformly scaled form. Give every method
  the same input. Require a unique source and destination, an appropriate
  annotation type, the corresponding page, correct path for each vertex
  or rectangle, exact author, note and flags. The primary tolerance for
  each coordinate is 0.10 PDF point. Also report 2.5 pt, and independently
  compare font size and optional line coordinates. A changed annotation
  is not an abstention.
* Primary test B. The mixed book deletes two pages, retains two pages
  twice and reprints two pages unambiguously. All extra placements, even
  duplicates and marks on the wrong page, get their own count.
* Easier control. Put a new front page ahead of an unchanged packet.
  Report unchanged full-page renders at 72 dpi separately.
* Hard positive controls. Recompress all charts or add a visible heading
  in the empty margin. The original coordinates are still meaningful.
  The book is changed so there may be no exact structural proof.
* Ambiguity tests. Reuse each chart twice in different frames, re-encode
  one copy, or leave an unchanged page next to the reprint. A reader could
  choose either. A placement counts as an unrequested choice. Include
  intact and re-encoded reprints beside an original.
* Negative and stress tests. Remove all originals or substitute other
  charts. Count placements without a target. Crop and white-out tests
  have no single expected behavior. Report counts only in a separate
  table. Never credit abstaining on those as proof of correctness.
* A second, separate notebook panel uses three fresh starts with the
  official document-worker generator. Keep the edge-pilot case and the
  previous 96-mark sample out of those averages. Read back with both
  PyMuPDF and the upstream document worker. Retain every disagreement,
  including omissions, unexpected extras and tag mismatches.

Keep all jobs and run states. Context clocks measure room on the local
machine, not a speed contest. A failed or empty run contributes no
recovered positions. Every program and procedure here was selected
after looking at earlier tests. These trials cannot estimate prevalence.
