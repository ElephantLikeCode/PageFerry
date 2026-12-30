///|
test "a marginal proof mark can belong to the lower line without being highlighted" {
  let cell : FixedArray[Double] = [
    20, 54, 38, 54, 0, 10, 0.9, -0.2, 38, 54, 55, 54, 0, 10, 0.9, -0.2, 55, 54, 80,
    54, 0, 10, 0.9, -0.2, 20, 40, 27, 40, 0, 10, 0.9, -0.2, 27, 40, 34, 40, 0, 10,
    0.9, -0.2, 34, 40, 38, 40, 0, 10, 0.9, -0.2, 71, 40, 79, 40, 0, 10, 0.9, -0.2,
  ]
  let box : FixedArray[Double] = [
    20, 63, 80, 63, 20, 43, 80, 43, 20, 49, 38, 49, 20, 34, 38, 34,
  ]
  let check = fn() {
    @citation.detached_closer(cell, cell, 0, 3, 7, 0, box, 1.0, ".■")
  }
  assert_true(check())
  assert_false(
    @citation.detached_closer(cell, cell, 0, 3, 7, 0, box, 1.0, ".3"),
  )
  assert_false(
    @citation.detached_closer(cell, cell, 0, 3, 7, 0, box, 1.0, "-□"),
  )
  assert_false(
    @citation.detached_closer(cell, cell, 0, 3, 7, 1, box, 1.0, ".□"),
  )
  assert_false(
    @citation.detached_closer(cell, cell, 0, 3, -1, 0, box, 1.0, ".□"),
  )
  box[10] = 79.0
  box[14] = 79.0
  assert_false(check())
  box[10] = 38.0
  box[14] = 38.0
  cell[49] = 44.0
  assert_false(check())
  cell[49] = 40.0
  cell[48] = 51.0
  assert_false(check())
}
