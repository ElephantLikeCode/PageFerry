///|
fn mock_column(
  width : Double,
  drift : Bool,
  shift : Double,
  body : Int32,
) -> FixedArray[Double] {
  let g = FixedArray::make(8 * (body + 2) * 6, 0.0)
  for j = 0; j < 6; j = j + 1 {
    for k = 0; k < body + 2; k = k + 1 {
      let z = (j * (body + 2) + k) * 8
      let x = if k < 2 {
        width + k.to_double() * 5.0 + (if drift && j == 4 { 5.0 } else { 0.0 })
      } else {
        72.0 + k.to_double() * 5.0
      }
      let y = 600.0 - j.to_double() * 68.0 + (if k < 2 { shift } else { 0.0 })
      g[z] = x
      g[z + 1] = y
      g[z + 2] = x + 5.0
      g[z + 3] = y
      g[z + 5] = 10.0
    }
  }
  g
}

///|
test "margin labels must line up with the paragraph, not just count up" {
  let page : FixedArray[Double] = [0.0, 0.0, 625.0, 760.0]
  fn sample(body : Int32) -> Array[Int32] {
    let rows = []
    for j = 0; j < 6; j = j + 1 {
      rows.push(j * (body + 2))
      rows.push(j * (body + 2) + 2)
      rows.push((j + 2) * 5)
    }
    rows
  }
  let regular = mock_column(38.0, false, 0.0, 64)
  let ids = sample(64)
  assert_true(line_number_column(regular, page, ids))
  assert_false(line_number_column(mock_column(86.0, false, 0.0, 64), page, ids))
  assert_false(line_number_column(mock_column(38.0, true, 0.0, 64), page, ids))
  assert_false(
    line_number_column(mock_column(38.0, false, -11.0, 64), page, ids),
  )
  assert_false(
    line_number_column(mock_column(38.0, false, 0.0, 24), page, sample(24)),
  )
  ids[8] = 35
  assert_false(line_number_column(regular, page, ids))
  ids[8] = 20
  ids[4] = -1
  assert_false(line_number_column(regular, page, ids))
  assert_false(line_number_column(regular, page, []))
  assert_false(line_number_column([], page, sample(64)))
}
