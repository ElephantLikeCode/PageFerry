# Inspect a saved annotation at reading size

An old edition may end a line with `manu-` and continue with `script`.
A revised edition may set the whole word on one line. Calling
`window` once per page lets a reader check the actual ink at either
end without drawing a second highlight over the original one.

Import `"ElephantLikeCode/page_ferry/inspection/lens"`. Convert all
coordinates to the displayed page first. Apply its rotation, crop and
unit scale. The origin is at top left and y increases down the page.
Each group of eight values holds the x and y coordinates of four
corners. Preserve the order of the groups.

```moonbit
fn line_edge() -> @lens.Window? {
  let q : FixedArray[Double] = [
    403.0, 90.0, 502.0, 90.0, 403.0, 102.0, 502.0, 102.0,
    60.0, 106.0, 96.0, 106.0, 60.0, 118.0, 96.0, 118.0,
  ]
  @lens.window(612.0, 792.0, q, FirstRight, true)
}
```

- `Whole` fits the entire mark. `FirstLeft`, `FirstRight` and
  `LastRight` refer to physical ends of the supplied rectangles.
  They do not determine reading order.
- The last argument selects a closer view on narrow screens. Scale
  both axes by the same amount when rendering. Clip to the returned
  rectangle and leave annotation painting enabled.
- Invalid input, degenerate boxes and a completely off-page rectangle
  produce `None`. The limits are 2,000 rectangles per mark and one
  million viewport units per page dimension. Offer the full page on
  failure.

The result is a camera position. It says nothing about the correctness
of a placement. In PageFerry the second set of points is read back from
the saved PDF after the export audit. Neither the suggested text nor
a drawn overlay is used as evidence of the final appearance.

## Compare visible changes

Render the revised page **before and after writing** with the same page
box, transform, annotation flags and background. Pass equal-sized strips
in opaque RGBA order. The next example has a yellow patch next to an
unchanged black letter. Inside a changed area the colour scale runs
from pale blue for dark ink to dark blue for white paper.

```moonbit
fn yellow_patch() -> Int? {
  let paper : FixedArray[Byte] = [255, 255, 255, 255, 0, 0, 0, 255]
  let proof : FixedArray[Byte] = [255, 225, 70, 255, 0, 0, 0, 255]
  let view : FixedArray[Byte] = FixedArray::make(8, 0)
  @lens.contrast(paper, proof, view, 32)
}
```

Here the result is `Some(1)`. The first pixel turns dark blue in
`view`, the second pale grey. The images passed in as `paper` and
`proof` stay unchanged. Use a separate output. At least one colour
channel must change by the specified amount (1 to 255). Smaller changes
are suppressed. Up to 1,048,576 pixels are accepted per strip. A
malformed strip or translucent pixel yields `None` with no output writes.

This view is for inspection only. Changes may include nearby marks or
renderer differences. A transparent or perfectly overlapping mark might
produce no visible difference. Always offer the original renderings.
