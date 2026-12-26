///|
fn strip() -> FixedArray[Double] {
  [
    0.0, 20, 4, 20, 0, 10, 0.8, -0.2, 4, 20, 8, 20, 0, 10, 0.8, -0.2, 8, 20, 16,
    20, 0, 10, 0.8, -0.2, 0, 5, 4, 5, 0, 10, 0.8, -0.2,
  ]
}

///|
test "quad selection includes full-width letters, ignores backwards bottom order" {
  let s = select_glyphs(strip(), [4.0, 28, 16, 28, 16, 18, 4, 18])
  assert_eq(s.start, 1)
  assert_eq(s.end, 3)
  assert_eq(s.holes, 0)
}

///|
test "a line wrap never highlights the unselected remainder of the first line" {
  let quads = new_quads(strip(), 1, 4)
  assert_eq(quads.length(), 16)
  assert_eq(quads[0], 4.0)
  assert_eq(quads[8], 0.0)
  assert_eq(quads[10], 4.0)
  assert_eq(new_quads(strip(), 0, 5).length(), 0)
}

///|
test "noncontiguous marks include a counted hole" {
  let s = select_glyphs(strip(), [
    0.0, 28, 4, 28, 0, 18, 4, 18, 8, 28, 16, 28, 8, 18, 16, 18,
  ])
  assert_eq(s.holes, 1)
  assert_eq(s.used, 2)
}

///|
test "rotated words survive a geometry round trip" {
  let g : FixedArray[Double] = [
    11.0, 3, 11, 9, -10, 0, 0.8, -0.2, 11, 9, 11, 15, -10, 0, 0.8, -0.2,
  ]
  let q = new_quads(g, 0, 2)
  assert_eq(q.length(), 8)
  assert_eq(select_glyphs(g, FixedArray::makei(q.length(), i => q[i])).used, 2)
}

///|
test "two layers over the same baseline cannot be bulk-approved" {
  let overlapping : FixedArray[Double] = [
    0.0, 12, 6, 12, 0, 10, 0.8, -0.2, 6, 12, 12, 12, 0, 10, 0.8, -0.2, 3, 12, 9,
    12, 0, 10, 0.8, -0.2,
  ]
  assert_false(reversible(overlapping, 0, 2))
  assert_true(reversible(strip(), 1, 4))
  assert_false(reversible(strip(), 1, 10))
}
