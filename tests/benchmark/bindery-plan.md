# Unseen scan editions with explicit counterexamples

This last sample is separate from the engineering replays. Select 12 new
four-page books from the Berlin OCR-D-GT-VD-SBB release, positions 29–40
of the hash ordering used in both prior selections. Reject any overlap by
work or file. Use every eligible line as sampled by the unchanged function
scan_stage.selected. No substitution for a poor result or missing download.

Use the same 4 original pages and highlights in each of five arms. Markup
is synthetic and the observations are paired, not independent. These are
experiments on a public collection and editing processes, not original
annotations by readers of those books. Never sum the repeated counts.

1. Unpacked. Reorder JPEG scans and store their RGB values losslessly.
2. Reduced. Shuffle again. For each image choose a predetermined ratio in
   0.61, 0.69, 0.72, 0.80, 0.87 and 0.94, using Lanczos, then alternate
   between lossless and JPEG storage. Preserve the physical placement. The
   0.61 examples are deliberately below the candidate's automatic range.
3. Editor. Keep the page order. Use the actual PyMuPDF Document.rewrite_images
   with quality 72 on a clean unannotated copy of the original document.
   Record whether the rewritten file changes the embedded image bytes.
4. Reprint. Keep the page order. Rasterize the full, unmarked page at
   126 dpi with MuPDF before putting each image on a fresh page with the
   original dimensions. This destroys the PDF's original drawing program.
5. Mixed. Shuffle and re-encode. Keep one page resampled. Delete a second.
   Put both an exact and a resampled copy of the third in the destination.
   On the fourth, cover a small part of each marked line before scaling.
   The desired action is to withhold all automatic placements except the
   first. Cycle the four roles over the twelve books.

All source PDFs are RGB JPEG, quality 89. Marking and measurement follow
scan_score.py. Check annotation IDs, position, page, author and paint, and
compare the background after export. Report failures explicitly. These
criteria do not measure the validity or accuracy of OCR. There is no text
layer in these inputs. Use a new, frozen candidate plus 0.6.8, the same
four Cloner configurations, maforn and local Gamma. None receives any page
hints. Do not modify scoring to reflect the winning approach. Do not use
outcomes for tuning the reported candidate.

The upstream README and citation file state CC BY 4.0. Its LICENSE.md
supplies CC BY-SA 4.0. Keep its authorship and license records together,
and license any redistributed adapted samples under CC BY-SA 4.0.
