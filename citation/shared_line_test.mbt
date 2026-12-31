///|
// The selected cells are [4,12). In one fixture two letters share a
// printed origin just outside the selection. In the other they are
// smaller than the rest of the line and end a subscript.
fn run_grid(dx : Double, dy : Double, subscript : Bool) -> FixedArray[Double] {
  let grid = FixedArray::make(16 * 8, 0.0)
  for i in 0..<16 {
    let slot = if subscript && i == 8 {
      7
    } else if !subscript && i == 2 {
      3
    } else {
      i
    }
    let small = subscript && (i == 7 || i == 8)
    let x = slot.to_double() * 5.0 + dx
    let y = 80.0 + dy - (if small { 1.4 } else { 0.0 })
    let k = i * 8
    grid[k] = x
    grid[k + 1] = y
    grid[k + 2] = x + 5.0
    grid[k + 3] = y
    grid[k + 5] = if small { 7.0 } else { 10.0 }
    grid[k + 6] = 0.8
    grid[k + 7] = -0.2
  }
  grid
}

///|
fn drawing(small : Bool) -> FixedArray[Double] {
  if small {
    [
      120.0, 128.0, 135.0, 128.0, 120.0, 118.0, 135.0, 118.0, 135.0, 124.2, 140.0,
      124.2, 135.0, 117.2, 140.0, 117.2, 145.0, 128.0, 160.0, 128.0, 145.0, 118.0,
      160.0, 118.0,
    ]
  } else {
    [120.0, 128.0, 160.0, 128.0, 120.0, 118.0, 160.0, 118.0]
  }
}

///|
fn origin() -> FixedArray[Double] {
  [19.99998, 88.1, 60.0, 88.1, 19.99998, 76.9, 60.0, 76.9]
}

///|
fn move_line(
  a : FixedArray[Double],
  b : FixedArray[Double],
  sub : Bool,
) -> FixedArray[Double] {
  @citation.shared_line(a, b, 4, 12, 4, origin(), drawing(sub), 1.0)
}

///|
test "a translation carries the source boundary even when it differs from a redrawn edge by less than a pixel" {
  for small in [true, false] {
    let a = run_grid(0, 0, small)
    let b = run_grid(100, 40, small)
    let out = move_line(a, b, small)
    assert_eq(out.length(), 8)
    for i in 0..<8 {
      assert_eq(out[i], origin()[i] + (if i % 2 == 0 { 100.0 } else { 40.0 }))
    }
    assert_eq(move_line(a, b, !small).length(), 0)
  }
}

///|
test "moving one cell, including either flank, blocks the translation" {
  for small in [true, false] {
    let a = run_grid(0, 0, small)
    for i in 0..<(16 * 8) {
      let b = run_grid(100, 40, small)
      b[i] += 0.08
      assert_eq(move_line(a, b, small).length(), 0)
    }
    let i = if small { 8 } else { 2 }
    let b = run_grid(100, 40, small)
    b[i * 8 + 1] += 0.001
    assert_eq(move_line(a, b, small).length(), 0)
  }
}

///|
test "do not include a second column, a neighbour or an independently placed raised label" {
  for small in [true, false] {
    for k in [0, 4, 7, 9, 13] {
      let a = run_grid(0, 0, small)
      let b = run_grid(100, 40, small)
      for side in 0..<2 {
        let g = if side == 0 { a } else { b }
        if k == 0 || k == 13 {
          g[k * 8] = 34 + 100 * side.to_double()
          g[k * 8 + 2] = g[k * 8] + 2.0
        } else {
          g[k * 8 + 1] += 7.0
          g[k * 8 + 3] += 7.0
        }
      }
      assert_eq(move_line(a, b, small).length(), 0)
    }
  }
}

///|
test "kerning must not turn into a new selection" {
  let a = run_grid(0, 0, false)
  let b = run_grid(100, 40, false)
  a[96] -= 0.1
  b[96] -= 0.1
  assert_eq(move_line(a, b, false).length(), 8)
  a[96] -= 0.2
  b[96] -= 0.2
  assert_eq(move_line(a, b, false).length(), 0)
}

///|
test "reject nonfinite inputs, invalid ranges and unrelated plain runs" {
  let g = run_grid(0, 0, false)
  let h = run_grid(100, 40, false)
  let s = origin()
  let d = drawing(false)
  let refuse = fn(i, j, k, z) {
    @citation.shared_line(g, h, i, j, k, s, d, z).length() == 0
  }
  assert_true(refuse(3, 12, 4, 1.0))
  assert_true(refuse(4, 2147483647, 4, 1.0))
  assert_true(refuse(4, 12, 2147483647, 1.0))
  assert_true(refuse(4, 12, 4, 0.0))
  let zero = g[4]
  g[0] = zero / zero
  assert_true(refuse(4, 12, 4, 1.0))
  assert_eq(@citation.shared_line([], [], 0, 0, 0, [], [], 1.0).length(), 0)
  let a = run_grid(0, 0, false)
  let b = run_grid(100, 40, false)
  a[16] -= 5.0
  a[18] -= 5.0
  b[16] -= 5.0
  b[18] -= 5.0
  assert_eq(move_line(a, b, false).length(), 0)
}
