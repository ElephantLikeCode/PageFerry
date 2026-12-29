///|
test "unchanged pages need a unique witness in both directions" {
  assert_eq(
    pair_surfaces(["a", "a", "b", "", "c", "d", "e"], ["d", "c", "a", "b", "b"]),
    [-2, -2, -2, -3, 1, 0, -1],
  )
}

///|
test "disjoint highlights preserve holes and reject empty boxes" {
  let grid : FixedArray[Double] = [
    0, 0, 10, 0, 0, 10, 1, 0, 10, 0, 20, 0, 0, 10, 1, 0, 20, 0, 30, 0, 0, 10, 1,
    0,
  ]
  let q : FixedArray[Double] = [
    20, 10, 30, 10, 20, 0, 30, 0, 0, 10, 10, 10, 0, 0, 10, 0,
  ]
  let ranges = separate_runs(grid, q)
  assert_eq(ranges.length(), 2)
  assert_eq(ranges[0].end, 1)
  assert_eq(ranges[1].start, 2)
  for i in 0..<8 {
    q[i] += 50.0
  }
  assert_eq(separate_runs(grid, q).length(), 0)
}
