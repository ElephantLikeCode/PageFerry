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
