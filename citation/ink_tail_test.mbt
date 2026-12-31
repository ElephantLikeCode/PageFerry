///|
fn row_mask() -> FixedArray[Int32] {
  let m = FixedArray::make(120 * 40, 0)
  for y in 12..<32 {
    for x in 2..<104 {
      m[y * 120 + x] = 1
    }
  }
  for y in 21..<24 {
    for x in 106..<117 {
      m[y * 120 + x] = 1
    }
  }
  m
}

///|
test "a stroke beyond the reconstructed first line remains visible" {
  let saved : FixedArray[Double] = [
    270, 520, 300, 520, 270, 510, 300, 510, 55, 508, 69, 508, 55, 498, 69, 498,
  ]
  let drawn : FixedArray[Double] = [
    269.5, 519, 295, 519, 269.5, 510, 295, 510, 55, 507, 69, 507, 55, 499, 69, 499,
  ]
  let ink = row_mask()
  assert_true(@citation.preserved_tail(saved, drawn, ink, row_mask(), 120, 40))
  let altered = row_mask()
  altered[14 * 120 + 7] = 0
  assert_false(@citation.preserved_tail(saved, drawn, ink, altered, 120, 40))
  assert_false(@citation.preserved_tail(saved, drawn, [], [], 120, 40))
  assert_false(@citation.preserved_tail(saved, drawn, ink, ink, 119, 40))
  let blank = FixedArray::make(120 * 40, 0)
  assert_false(@citation.preserved_tail(saved, drawn, blank, blank, 120, 40))
  for i in [0, 3, 6, 9, 13] {
    let moved = drawn.copy()
    moved[i] += 7.0
    assert_false(@citation.preserved_tail(saved, moved, ink, ink, 120, 40))
  }
  let closed = ink.copy()
  closed[22 * 120 + 104] = 1
  closed[22 * 120 + 105] = 1
  assert_false(@citation.preserved_tail(saved, drawn, closed, closed, 120, 40))
  let mark = ink.copy()
  for j in 5..<35 {
    mark[j * 120 + 115] = 1
  }
  assert_false(@citation.preserved_tail(saved, drawn, mark, mark, 120, 40))
  let invalid = ink.copy()
  invalid[0] = 2
  assert_false(
    @citation.preserved_tail(saved, drawn, invalid, invalid, 120, 40),
  )
}
