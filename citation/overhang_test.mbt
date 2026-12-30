///|
fn set_ending(dx : Double, dy : Double) -> FixedArray[Double] {
  let g = FixedArray::make(16 * 8, 0.0)
  for i in 0..<16 {
    let j = i * 8
    let col = if i < 4 {
      i
    } else if i == 11 {
      6
    } else if i < 12 {
      i - 4
    } else {
      i - 12
    }
    let x = 20.0 + dx + col.to_double() * 5.0
    let y = 80.0 +
      dy +
      (if i < 4 { 13.0 } else if i < 12 { 0.0 } else { -13.0 })
    g[j] = x
    g[j + 1] = y
    g[j + 2] = x + 5.0
    g[j + 3] = y
    g[j + 5] = 10.0
    g[j + 6] = 0.8
    g[j + 7] = -0.2
  }
  g
}

///|
fn shift_edge(
  a : FixedArray[Double],
  b : FixedArray[Double],
  end : Double,
) -> FixedArray[Double] {
  @citation.ligature_quad(
    a,
    b,
    4,
    12,
    4,
    [20.0, 88.1, end, 88.1, 20.0, 77.9, end, 77.9],
    [220.0, 138.0, 255.0, 138.0, 220.0, 128.0, 255.0, 128.0],
    1.0,
  )
}

///|
test "shared glyph keeps its original padding after a column move" {
  let g = set_ending(0, 0)
  let h = set_ending(200, 50)
  let result = shift_edge(g, h, 57.5)
  assert_eq(result.length(), 8)
  assert_eq(result[2], 257.5)
  assert_eq(result[7], 127.9)
  for end in [55.0, 55.6, 59.1, 100.0] {
    assert_eq(shift_edge(g, h, end).length(), 0)
  }
}

///|
test "a drifting flank or a split letter must not carry its old extent" {
  let a = set_ending(0, 0)
  for i in [0, 8, 32, 59, 85, 91, 103, 124] {
    let b = set_ending(200, 50)
    b[i] += 0.12
    assert_eq(shift_edge(a, b, 57.5).length(), 0)
  }
  let h = set_ending(200, 50)
  h[88] += 0.005
  assert_eq(shift_edge(a, h, 57.5).length(), 0)
}

///|
test "reject a neighbor covered only by the translated extension" {
  for t in [0, 8, 13] {
    let a = set_ending(0, 0)
    let b = set_ending(200, 50)
    // A second text run is inside the overhang. The outer grid still
    // undergoes the same translation, including the interfering run.
    for r in 0..<2 {
      let g = if r == 0 { a } else { b }
      g[8 * t] = 55.1 + r.to_double() * 200.0
      g[8 * t + 2] = 58.1 + r.to_double() * 200.0
      g[8 * t + 1] = 80.0 + r.to_double() * 50.0
      g[8 * t + 3] = 80.0 + r.to_double() * 50.0
    }
    assert_eq(shift_edge(a, b, 57.5).length(), 0)
  }
  assert_eq(@citation.ligature_quad([], [], 0, 1, 0, [], [], 1.0).length(), 0)
}
