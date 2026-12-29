///|
fn edge_sample(last : Double) -> FixedArray[Double] {
  [
    0,
    20,
    4,
    20,
    0,
    10,
    0.8,
    -0.2,
    10,
    20,
    14,
    20,
    0,
    10,
    0.8,
    -0.2,
    14,
    20,
    18,
    20,
    0,
    10,
    0.8,
    -0.2,
    10,
    8,
    14,
    8,
    0,
    10,
    0.8,
    -0.2,
    last,
    8,
    last + 4.0,
    8,
    0,
    10,
    0.8,
    -0.2,
  ]
}

///|
test "old multiline highlighter covers the same ordered range after rounding" {
  let left = edge_sample(20)
  let right = edge_sample(20)
  right[10] = 14.012
  let box : FixedArray[Double] = [
    10, 29, 20, 29, 10, 17, 20, 17, 10, 17, 14, 17, 10, 5, 14, 5,
  ]
  let fit : FixedArray[Double] = [
    10, 28, 18, 28, 10, 18, 18, 18, 10, 16, 14, 16, 10, 6, 14, 6,
  ]
  assert_eq(
    @citation.assess_edges(left, right, 1, 4, box, fit, 1),
    KeepOriginal,
  )
  assert_eq(@citation.assess_edges(left, right, 1, 4, fit, fit, 1), NoOverhang)
  assert_eq(@citation.assess_edges(left, right, 1, 4, box, fit, 2), Drift)
  assert_eq(
    @citation.assess_edges(left, edge_sample(10), 1, 4, box, fit, 1),
    OtherGlyph,
  )
  assert_eq(
    @citation.assess_edges(left, edge_sample(12), 1, 4, box, fit, 1),
    AmbiguousEdge,
  )
  assert_eq(@citation.assess_edges(left, right, 1, 3, box, fit, 1), OtherGlyph)
  assert_eq(@citation.assess_edges(left, right, 1, 4, box, fit, 0), InvalidData)
  assert_eq(
    @citation.assess_edges(left, right, -1, 4, box, fit, 1),
    InvalidData,
  )
  assert_eq(@citation.assess_edges(left, [], 1, 4, box, fit, 1), InvalidData)
  assert_eq(@citation.assess_edges(left, right, 1, 4, [], fit, 1), InvalidData)
  right[10] = 14.1
  assert_eq(@citation.assess_edges(left, right, 1, 4, box, fit, 1), Drift)
  box[2] = 22
  assert_eq(
    @citation.assess_edges(left, left, 1, 4, box, fit, 1),
    NotComparable,
  )
}

///|
test "reject overlaps, order changes, over-wide highlights and missing lines" {
  let g = edge_sample(20)
  let q : FixedArray[Double] = [
    10, 29, 20, 29, 10, 17, 20, 17, 10, 17, 14, 17, 10, 5, 14, 5,
  ]
  let reversed : FixedArray[Double] = [
    10, 17, 14, 17, 10, 5, 14, 5, 10, 29, 20, 29, 10, 17, 20, 17,
  ]
  let r : FixedArray[Double] = [
    10, 28, 18, 28, 10, 18, 18, 18, 10, 16, 14, 16, 10, 6, 14, 6,
  ]
  let rr : FixedArray[Double] = [
    10, 16, 14, 16, 10, 6, 14, 6, 10, 28, 18, 28, 10, 18, 18, 18,
  ]
  assert_eq(@citation.assess_edges(g, g, 1, 4, reversed, rr, 1), EmptyRun)
  q[8] = 0
  q[12] = 0
  assert_eq(@citation.assess_edges(g, g, 1, 4, q, r, 1), NotComparable)
  q[8] = 10
  q[12] = 10
  q[9] = 28
  q[11] = 28
  r[9] = 28
  r[11] = 28
  assert_eq(@citation.assess_edges(g, g, 1, 4, q, r, 1), OtherGlyph)
}
