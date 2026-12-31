///|
/// Thirteen cells, two physical lines. Cells eight and nine share a
/// glyph. Origin and padding are synthetic and use PDF coordinates.
fn wrapped_grid(x : Double, y : Double) -> FixedArray[Double] {
  let out = FixedArray::make(13 * 8, 0.0)
  for i in 0..<13 {
    let left = if i < 7 {
      100.0 + 5.0 * i.to_double()
    } else if i < 10 {
      15.0 + 5.0 * (i - 7).min(1).to_double()
    } else {
      29.0 + 5.0 * (i - 10).to_double()
    }
    let baseline = if i < 7 { 80.0 } else { 68.0 }
    out[i * 8] = left + x
    out[i * 8 + 1] = baseline + y
    out[i * 8 + 2] = left + x + 5.0
    out[i * 8 + 3] = baseline + y
    out[i * 8 + 5] = 10.0
    out[i * 8 + 6] = 0.75
    out[i * 8 + 7] = -0.17
  }
  out
}

///|
fn wrapped_source(right : Double) -> FixedArray[Double] {
  [
    115.0, 87.8, 135.0, 87.8, 115.0, 77.8, 135.0, 77.8, 15.0, 75.8, right, 75.8,
    15.0, 65.8, right, 65.8,
  ]
}

///|
fn wrapped_draw() -> FixedArray[Double] {
  [
    315.0, 387.4, 335.0, 387.4, 315.0, 378.0, 335.0, 378.0, 215.0, 375.4, 225.0,
    375.4, 215.0, 366.0, 225.0, 366.0,
  ]
}

///|
test "preserve the drawn end of the second line without padding the first" {
  let a = wrapped_grid(0.0, 0.0)
  let b = wrapped_grid(200.0, 300.0)
  let q = wrapped_source(27.5)
  let u = @citation.wrapped_ligature(a, b, 3, 10, 3, q, wrapped_draw(), 1.0)
  assert_eq(u.length(), 16)
  for i in 0..<16 {
    assert_eq(u[i], q[i] + (if i % 2 == 0 { 200.0 } else { 300.0 }))
  }
  for end in [24.0, 25.0, 25.7, 29.8, 50.0] {
    assert_true(
      @citation.wrapped_ligature(
        a,
        b,
        3,
        10,
        3,
        wrapped_source(end),
        wrapped_draw(),
        1.0,
      ).is_empty(),
    )
  }
}

///|
test "a changed baseline or unrelated ink invalidates the transfer" {
  let a = wrapped_grid(0.0, 0.0)
  let q = wrapped_source(27.5)
  for point in [0, 24, 27, 40, 44, 45, 59, 72, 74, 80, 97] {
    let b = wrapped_grid(200.0, 300.0)
    b[point] += 0.25
    assert_true(
      @citation.wrapped_ligature(a, b, 3, 10, 3, q, wrapped_draw(), 1.0).is_empty(),
    )
  }
  let b = wrapped_grid(200.0, 300.0)
  // The following cell would be touched by the old padding in both editions.
  for g in [a, b] {
    g[80] -= 2.5
  }
  assert_true(
    @citation.wrapped_ligature(a, b, 3, 10, 3, q, wrapped_draw(), 1.0).is_empty(),
  )
}

///|
test "refuse invalid geometry and truncated cells" {
  let a = wrapped_grid(0.0, 0.0)
  let b = wrapped_grid(200.0, 300.0)
  let q = wrapped_source(27.5)
  let r = wrapped_draw()
  assert_true(@citation.wrapped_ligature(a, b, -1, 10, 3, q, r, 1.0).is_empty())
  assert_true(@citation.wrapped_ligature(a, b, 3, 11, 3, q, r, 1.0).is_empty())
  assert_true(@citation.wrapped_ligature(a, b, 3, 10, 4, q, r, 1.0).is_empty())
  assert_true(@citation.wrapped_ligature(a, b, 3, 10, 3, q, r, 0.0).is_empty())
  assert_true(@citation.wrapped_ligature(a, b, 3, 10, 3, q, [], 1.0).is_empty())
  a[66] -= 0.01
  assert_true(@citation.wrapped_ligature(a, b, 3, 10, 3, q, r, 1.0).is_empty())
}
