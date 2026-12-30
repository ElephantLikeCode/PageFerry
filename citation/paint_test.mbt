///|
test "trim empty margin instead of dropping the operator's reported center" {
  let h = operator_run()
  // The original generous padding would strike the line above on the
  // new sheet. There is room for both the ink and the reported center.
  h[24] = 19
  h[25] = 35
  h[26] = 23
  h[27] = 35
  let a = operator_run()
  let q = @citation.terminal_operator(
    a,
    h,
    2,
    2,
    [4, 35.5, 28, 35.5, 4, 17.5, 28, 17.5],
    1,
    ring_mask(),
    ring_mask(),
  )
  assert_eq(q.length(), 8)
  assert_true(q[1] > 30 && q[1] < 33 && q[5] < 18)
  assert_eq(a, operator_run())
}

///|
test "spend at most the edge clearance confirmed on the two masked crops" {
  let h = operator_run()
  h[24] = 27.93
  let q = paint_operator(h, ring_mask())
  assert_eq(q.length(), 8)
  assert_true(q[0] > 18 && q[2] < h[24] && q[2] >= 28 - 10.0 / 64.0)
  h[24] = 27.6
  assert_eq(paint_operator(h, ring_mask()).length(), 0)
}

///|
fn label_run(scale : Double) -> FixedArray[Double] {
  let g = shift_cells(0, 0)
  for i in 0..<6 {
    for coord in 0..<4 {
      let k = i * 8 + coord
      g[k] = g[k] * scale
    }
    g[i * 8 + 5] = scale
  }
  g
}

///|
fn copy_label(h : FixedArray[Double]) -> FixedArray[Double] {
  @citation.scaled_label(
    label_run(1),
    h,
    1,
    5,
    1,
    [10, 28, 26, 28, 10, 18, 26, 18],
    [12.5, 26, 32.5, 26, 12.5, 24.75, 32.5, 24.75],
    1,
  )
}

///|
test "a one-unit figure font keeps its reader's highlight after uniform rescaling" {
  let h = label_run(1.25)
  assert_eq(copy_label(h), [12.5, 35, 32.5, 35, 12.5, 22.5, 32.5, 22.5])
  assert_eq(h, label_run(1.25))
  h[19] += 1.0
  assert_eq(copy_label(h).length(), 0)
}

///|
test "a collapsed label cannot pull in its neighbor, rotate, or change widths independently" {
  for k in [16, 18, 20, 21, 22, 23] {
    let h = label_run(1.25)
    h[k] += 0.25
    assert_eq(copy_label(h).length(), 0)
  }
  let h = label_run(1.25)
  h[40] = 32.25
  assert_eq(copy_label(h).length(), 0)
  assert_eq(copy_label([]).length(), 0)
  assert_eq(copy_label(shift_cells(0, 0)).length(), 0)
}

///|
test "ordinary text and a tall user box are insufficient to establish a collapsed font" {
  let g = shift_cells(0, 0)
  let q : FixedArray[Double] = [10, 28, 26, 28, 10, 18, 26, 18]
  assert_eq(@citation.scaled_label(g, g, 1, 5, 1, q, q, 1).length(), 0)
  assert_eq(
    @citation.scaled_label(
      g,
      g,
      1,
      5,
      1,
      q,
      [10, 21, 26, 21, 10, 20, 26, 20],
      1,
    ).length(),
    0,
  )
  assert_eq(@citation.scaled_label(g, g, -1, 2, 1, q, q, 1).length(), 0)
}

///|
fn operator_run() -> FixedArray[Double] {
  [
    4, 20, 9, 20, 0, 10, 0.8, -0.2, 10, 20, 15, 20, 0, 10, 0.8, -0.2, 18, 27.5, 28,
    27.5, 0, 10, 0.75, -0.25, 29, 18, 33, 18, 0, 7, 0.8, -0.2,
  ]
}

///|
fn ring_mask() -> FixedArray[Int32] {
  FixedArray::makei(6144, i => {
    let x = i % 64
    let y = i / 64
    if y >= 16 &&
      y <= 79 &&
      x >= 6 &&
      x < 58 &&
      (x <= 9 || x >= 54 || y <= 19 || y >= 76) {
      1
    } else {
      0
    }
  })
}

///|
fn paint_operator(
  grid : FixedArray[Double],
  mask : FixedArray[Int32],
) -> FixedArray[Double] {
  @citation.terminal_operator(
    operator_run(),
    grid,
    2,
    2,
    [4, 28, 28, 28, 4, 18, 28, 18],
    1,
    ring_mask(),
    mask,
  )
}

///|
test "isolate a raised operator without raising the entire sentence" {
  let g = operator_run()
  let q = paint_operator(g, ring_mask())
  assert_eq(q.length(), 8)
  assert_true(q[0] == 18 && q[2] == 28 && q[1] > 30 && q[5] < 18)
  assert_eq(g, operator_run())
  assert_true(@citation.missed_end(g, 2, [4, 28, 28, 28, 4, 18, 28, 18], 1))
  for end in [15.0, 24.0, 29.0] {
    assert_false(
      @citation.missed_end(g, 2, [4, 28, end, 28, 4, 18, end, 18], 1),
    )
  }
  assert_false(@citation.missed_end(g, 2, [4, 31, 28, 31, 4, 18, 28, 18], 1))
  assert_false(@citation.missed_end(g, 4, [], 1))
}

///|
test "reject clipped ink, blank crops, different shapes and an occupied edge" {
  assert_eq(paint_operator(operator_run(), []).length(), 0)
  assert_eq(
    paint_operator(operator_run(), FixedArray::make(6144, 0)).length(),
    0,
  )
  for bad in [2, 8 * 64 + 12, 95 * 64 + 22, 50 * 64] {
    let mask = ring_mask()
    mask[bad] = 1
    assert_eq(paint_operator(operator_run(), mask).length(), 0)
  }
  let other = ring_mask()
  for i in 20..<74 {
    for j in 14..<18 {
      other[i * 64 + j] = 1
    }
  }
  assert_eq(paint_operator(operator_run(), other).length(), 0)
  let h = operator_run()
  h[24] = 26.0
  assert_eq(paint_operator(h, ring_mask()).length(), 0)
  h[24] = 29.0
  h[17] -= 4.0
  assert_eq(paint_operator(h, ring_mask()).length(), 0)
}

///|
test "if a different row touches the nominal center use only verified printed ink" {
  let h = operator_run()
  h[24] = 19
  h[25] = 32
  h[26] = 23
  h[27] = 32
  let q = paint_operator(h, ring_mask())
  assert_eq(q.length(), 8)
  assert_true(q[1] < 29 && q[5] < 18)
  h[25] = 29
  h[27] = 29
  assert_eq(paint_operator(h, ring_mask()).length(), 0)
}
