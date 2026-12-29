///|
test "near neighbors only nominate unique scans" {
  let grids = fn(tones : Array[Double]) {
    FixedArray::makei(1024 * tones.length(), i => tones[i / 1024])
  }
  let a = grids([32.0, 68.0, 12.0])
  let b = grids([65.0, 12.01, 32.1])
  assert_eq(isolated_scans(a, b), [2, -1, 1])
  assert_eq(isolated_scans(b, a), [-1, 2, 0])
  assert_eq(isolated_scans(a, grids([32.0, 32.1])), [-1, -1, -1])
  assert_eq(isolated_scans(grids([32.0, 32.1]), a), [-1, -1])
  assert_eq(isolated_scans(a, grids([32.9, 32.0])), [-1, -1, -1])
  assert_eq(isolated_scans(a, grids([12.01, 68.0, 32.0])), [2, 1, 0])
  assert_eq(isolated_scans(grids([-1.0, 0.0]), a), [-1, -1])
  assert_eq(isolated_scans(a, grids([256.0])), [])
  assert_eq(isolated_scans(a, FixedArray::make(7, 0.0)), [])
  assert_eq(isolated_scans(grids(Array::make(255, 40.0)), a), [])
}
