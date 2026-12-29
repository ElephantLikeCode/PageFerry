# Correction to native sample preparation

The first native fixtures reset rich and action keys with a PDF null.
Cloner could transfer untouched inputs for which the neutral label
variant failed while recopying dictionaries. The initial series is
retained as a diagnostic only. It cannot be used to compare tools.

Create new fixtures from the originals by removing those keys from the
top-level annotation dictionary before saving. Preserve the selection of
documents, all IDs, answer keys, parent relationships, locations and
target bytes exactly. Reopen and compare the neutralized PDFs and their
content streams. Use the same scoring functions. All measured tools
must get the new identical files, including default, filtered, suggested
and assisted policies. Check the original file and a second way to
provide known page ranges when a Cloner error occurs. Report remaining
failures. The earlier results are not averaged with the new series.
