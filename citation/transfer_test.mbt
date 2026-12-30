///|
/// Four adjacent glyphs and two unselected neighbors, one on each side.
fn shift_cells(dx : Double, dy : Double) -> FixedArray[Double] {
  let g = FixedArray::make(48, 0.0)
  for i in 0..<6 {
    let x = match i {
      0 => 5.0
      1 => 10.0
      2 => 14.0
      3 => 18.0
      4 => 22.0
      _ => 30.0
    }
    let k = i * 8
    g[k] = x + dx
    g[k + 1] = 20.0 + dy
    g[k + 2] = x + dx + 4.0
    g[k + 3] = 20.0 + dy
    g[k + 5] = 10.0
    g[k + 6] = 0.8
    g[k + 7] = -0.2
  }
  g
}

///|
fn shift_normal(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
) -> FixedArray[Double] {
  @citation.translated_highlight(
    old,
    fresh,
    1,
    5,
    1,
    [10, 28, 28, 28, 10, 18, 28, 18],
    [14, 31, 30, 31, 14, 21, 30, 21],
    1,
  )
}

///|
test "translation retains a line ending without editing the input" {
  let g = shift_cells(0, 0)
  let h = shift_cells(4, 3)
  assert_eq(shift_normal(g, h), [14, 31, 32, 31, 14, 21, 32, 21])
  assert_eq(g, shift_cells(0, 0))
  assert_eq(h, shift_cells(4, 3))
  h[16] += 0.01
  assert_eq(shift_normal(g, h).length(), 8)
  h[16] += 0.04
  assert_eq(shift_normal(g, h).length(), 0)
}

///|
test "reject contact with adjacent ink even when its center is outside" {
  for x in [31.0, 31.5, 30.0] {
    let old = shift_cells(0, 0)
    let fresh = shift_cells(4, 3)
    fresh[40] = x
    fresh[42] = x + 4.0
    assert_eq(shift_normal(old, fresh).length(), 0)
  }
  let h = shift_cells(4, 3)
  // A vertically oriented neighbor extends to the left of its origin.
  h[40] = 35.0
  h[42] = 35.0
  h[44] = -6.0
  h[45] = 0.0
  assert_eq(shift_normal(shift_cells(0, 0), h).length(), 0)
  let g = shift_cells(0, 0)
  g[2] = 10.5
  assert_eq(shift_normal(g, shift_cells(4, 3)).length(), 0)
}

///|
test "a single mixed-level expression stays together after font metrics change" {
  let g = shift_cells(0, 0)
  let h = shift_cells(4, 3)
  for a in [g, h] {
    a[25] += 3.0
    a[27] += 3.0
    a[29] = 7.0
  }
  let saved : FixedArray[Double] = [10, 30, 26, 30, 10, 14, 26, 14]
  let rebuilt : FixedArray[Double] = [
    14, 31, 22, 31, 14, 21, 22, 21, 22, 33, 26, 33, 22, 26, 26, 26, 26, 31, 30, 31,
    26, 21, 30, 21,
  ]
  let attempt = fn() {
    @citation.translated_highlight(g, h, 1, 5, 1, saved, rebuilt, 1)
  }
  assert_eq(attempt().length(), 0)
  h[14] = 0.65
  assert_eq(attempt(), [14, 33, 30, 33, 14, 17, 30, 17])
  h[27] += 0.05
  assert_eq(attempt().length(), 0)
  h[27] -= 0.05
  rebuilt[8] = 20.0
  assert_eq(attempt().length(), 0)
}

///|
test "multiline membership, empty rectangles and interleaving" {
  let g = shift_cells(0, 0)
  let h = shift_cells(4, 3)
  for a in [g, h] {
    for i in 3..<5 {
      let k = i * 8
      a[k] -= 8.0
      a[k + 2] -= 8.0
      a[k + 1] -= 14.0
      a[k + 3] -= 14.0
    }
  }
  let saved : FixedArray[Double] = [
    10, 28, 20, 28, 10, 18, 20, 18, 10, 14, 20, 14, 10, 4, 20, 4,
  ]
  let rebuilt : FixedArray[Double] = [
    14, 31, 22, 31, 14, 21, 22, 21, 14, 17, 22, 17, 14, 7, 22, 7,
  ]
  assert_eq(
    @citation.translated_highlight(g, h, 1, 5, 1, saved, rebuilt, 1).length(),
    16,
  )
  h[40] = 18.0
  h[42] = 20.0
  h[41] = 8.0
  h[43] = 8.0
  assert_eq(
    @citation.translated_highlight(g, h, 1, 5, 1, saved, rebuilt, 1).length(),
    0,
  )
}

///|
test "never invent missing coverage, scale a box or exceed a page budget" {
  let g = shift_cells(0, 0)
  let h = shift_cells(4, 3)
  let q : FixedArray[Double] = [10, 28, 26, 28, 10, 18, 26, 18]
  let r : FixedArray[Double] = [14, 31, 30, 31, 14, 21, 30, 21]
  for unit in [0.0, 1.0, 12.0, 0.0 / 0.0] {
    assert_eq(
      @citation.translated_highlight(g, h, 1, 5, 1, q, r, unit).length(),
      0,
    )
  }
  q[2] = 28.0
  q[6] = 28.0
  assert_eq(@citation.translated_highlight(g, h, -1, 5, 1, q, r, 1).length(), 0)
  assert_eq(@citation.translated_highlight(g, h, 1, 5, 4, q, r, 1).length(), 0)
  assert_eq(@citation.translated_highlight(g, h, 1, 5, 1, q, [], 1).length(), 0)
  assert_eq(@citation.translated_highlight(g, [], 1, 5, 1, q, r, 1).length(), 0)
  r[4] = 14.125
  assert_eq(@citation.translated_highlight(g, h, 1, 5, 1, q, r, 1).length(), 0)
  let huge = FixedArray::make(120001 * 8, 0.0)
  assert_eq(shift_normal(g, huge).length(), 0)
  h[40] = 0.0 / 0.0
  assert_eq(shift_normal(g, h).length(), 0)
}
