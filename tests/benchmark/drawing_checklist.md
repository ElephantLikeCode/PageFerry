# How to score the engineering figures

The registration of source assignments and transformation classes precedes
the experiments. SuniPDF's inspect and apply commands are evaluated as an
upper bound given exact page pairs and control points. No human has
confirmed a visual PDF preview in these scripted runs. Unknown or refused
objects count as omissions. They are not re-injected as raw objects.
The page-map-only Cloner arm is also given correct positive pages.

Reopen every output with PyMuPDF. Compare actual displayed vertices and
line-end flags, or a reported annotation rectangle for boxes and ellipses.
Require the correct subtype, page and geometric error of at most 0.5 pt per
axis. Compensate for page rotation when reading annotation coordinates. There
is no alignment fitted to the output. A source is matched once and a result
is used once. Each shape within a book is geometry-distinct. Do not grant
any credit for a preserved ID in the wrong location. Separately count marks
on hazard pages and writes on keep pages that cannot be matched.

Compare prepared and re-opened annotation appearances at 2 pixels/pt with
the reference transformed by the requested scale and rotation. Apply alpha
threshold 24/255, 1.5 pt neighbourhood and require at least 95 percent
coverage of both masks. Also report exact pixels in the no-resizing
conditions, failures to render, agreement of author and note, stroke
width within 0.02 pt, stroke colour within 0.01/channel, plus annotation
layer disabled page identity. Rendering and localisation are separate.
A failed export cannot pass a visual check. Same placement with a different
author or no appearance is not called a different location.
Retain generated case inputs, responses and measurements locally. Share
numeric counts and checksums only, never PDF bytes. Report both versions
on the designated design set. Do not inspect adjudications of later sets
until the candidate build and metric implementation are pinned.
