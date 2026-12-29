# Inspect a batch and verify the exported copy

Import `"ElephantLikeCode/page_ferry/inspection"` in `moon.pkg`.

Freeze the eligible row order before creating an `Inspection`. Supply
uniform 30-bit words to `draw` for sampling without replacement. Inspect
the row returned by `next`, then record `Confirmed` or `Returned`.
A return must first remove the automatic decision in the host. Use
`expects` to detect changes to the original population. A sample cannot
guarantee the quality of uninspected rows.

Independently, use `ExportAudit` to register expected annotation names
and counts of existing marks on each affected page. Seal the list before
checking a fresh read of the saved file. Verify page, contents, visibility,
appearance and geometry in the host, then report the outcome. Check the
return value of every operation and require `complete` before sharing
the copy. The library never opens the PDF.
