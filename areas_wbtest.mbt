///|
test "one rectangle may cover parts of two interleaved text streams" {
  let grid : FixedArray[Double] = [
    0, 0, 10, 0, 0, 10, 1, 0, 80, 0, 90, 0, 0, 10, 1, 0, 10, 0, 20, 0, 0, 10, 1,
    0, 20, 0, 30, 0, 0, 10, 1, 0,
  ]
  let area : FixedArray[Double] = [0, 10, 30, 10, 0, 0, 30, 0]
  let r = covered_runs(grid, area)
  assert_true(
    r == [{ page: 0, start: 0, end: 1, }, { page: 0, start: 2, end: 4, }],
  )
  assert_eq(select_glyphs(grid, area).holes, 1)
  let overlap : FixedArray[Double] = [
    0, 10, 20, 10, 0, 0, 20, 0, 10, 10, 30, 10, 10, 0, 30, 0,
  ]
  assert_true(covered_runs(grid, overlap) == r)
  let bad : FixedArray[Double] = [
    0, 10, 30, 10, 0, 0, 30, 0, 50, 10, 60, 10, 50, 0, 60, 0,
  ]
  assert_true(covered_runs(grid, bad).is_empty())
  assert_true(covered_runs(grid, []).is_empty())
  assert_true(covered_runs(grid, [0, 10, 30, 10, 0, 0, 30]).is_empty())
  assert_true(covered_runs([0, 0, 10], area).is_empty())
}
