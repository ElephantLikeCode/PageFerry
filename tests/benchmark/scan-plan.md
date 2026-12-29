# Physical-page control

The source of the scan images and text-line coordinates is the OCR-D-GT-VD-SBB
project by Staatsbibliothek zu Berlin (CC BY 4.0). Use its pinned public tree.
Sample the four lowest path-sorted scans in each of 14 works. Include the two
long works and 12 four-page works with the lowest fixed work-ID hashes. Do not
substitute other scans based on how any tool handles these.

Use no underlying PDF text layer. Place up to eight synthetic yellow highlights
on existing annotated text lines per page. Scores refer to the source image
and location of the exported PDF marks, never recognition of the German,
French, Latin or Low German texts. None of these highlights are reader notes.
Compare locations separately from author and body fidelity. A PDF that is
missing, rejected or timed out must not earn a successful hit.

Use the same old pages across conditions. Test stable page numbers on a
rewritten file, insertion of a cover, a shuffled book, an unchanged scan
recompressed at a lower JPEG quality (same page numbers), and a mixed book.
In each mixed book keep one page, remove a second, repeat a third twice,
and erase the text underlying the highlights on the remaining sheet. Do not
choose the right copy for a duplicate. One desired outcome per original
highlight, including the requirement to withhold a location in these three
adverse conditions. Record all outputs, even failures. Do not pool repeated
old pages into a single accuracy figure or infer human gains.

Compare PageFerry's previous official comparison version and its follow-up,
Cloner fixed, page-box, exact, content-aware, the maforn CLI and local Gamma
export. Report page/text-only locators as out of scope where no text layer
exists. No tool is supplied with the correct mapping. This is a test of
registered methods on controlled inputs, not a blind evaluation of a
commercial application or evidence that deleted annotations are safe to destroy.
