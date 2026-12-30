///|
fn strip_grid() -> FixedArray[Double] {
  // One subscript in the middle, plus a large glyph belonging below it.
  let out = FixedArray::make(13 * 8, 0.0)
  for i in 0..<13 {
    let x = if i == 12 { 21.0 } else { i.to_double() * 5.0 }
    let y = if i == 12 { 29.0 } else if i == 9 { 31.2 } else { 32.0 }
    out[i * 8] = x
    out[i * 8 + 1] = y
    out[i * 8 + 2] = x + 5.0
    out[i * 8 + 3] = y
    out[i * 8 + 5] = if i == 9 { 6.0 } else { 9.0 }
    out[i * 8 + 6] = 0.72
    out[i * 8 + 7] = -0.2
  }
  out
}

///|
test "only the first line when a letter below intrudes" {
  let box : FixedArray[Double] = [0.0, 40.0, 60.0, 40.0, 0.0, 30.0, 60.0, 30.0]
  let g = strip_grid()
  let span = printed_line(g, box)
  assert_eq(span.length(), 2)
  assert_eq(span[0], 0)
  assert_eq(span[1], 12)
  g[12 * 8 + 5] = 14.0
  assert_eq(printed_line(g, box).length(), 0)
}

///|
test "no truncated row, hidden gap, rotated line or scrambled cells" {
  let box : FixedArray[Double] = [0.0, 40.0, 60.0, 40.0, 0.0, 30.0, 60.0, 30.0]
  for i in [0, 2, 3, 4, 5, 6, 7, 11 * 8, 11 * 8 + 2] {
    let g = strip_grid()
    g[i] = g[i] + 9.0
    assert_eq(printed_line(g, box).length(), 0)
  }
  let g = strip_grid()
  g[4 * 8 + 1] = 15.0
  g[4 * 8 + 3] = 15.0
  assert_eq(printed_line(g, box).length(), 0)
  assert_eq(printed_line([], box).length(), 0)
  assert_eq(printed_line([1.0], box).length(), 0)
  assert_eq(printed_line(strip_grid(), []).length(), 0)
  box[6] = 57.0
  assert_eq(printed_line(strip_grid(), box).length(), 0)
}
