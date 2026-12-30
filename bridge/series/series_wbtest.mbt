///|
fn field_grid(extra : Int32) -> FixedArray[Double] {
  let a = FixedArray::make(8 * (422 + extra), 0.0)
  for i in 0..<(422 + extra) {
    let j = i - 22
    let x = if i < 2 {
      295.0 + i.to_double() * 6.0
    } else {
      99.0 + (i % 40).to_double() * 6.0
    }
    let y = if i >= 422 {
      24.0
    } else if i < 2 {
      56.0
    } else if i < 22 {
      704.0
    } else {
      660.0 - (j / 40).to_double() * 58.0
    }
    a[i * 8] = x
    a[i * 8 + 1] = y
    a[i * 8 + 2] = x + 5.0
    a[i * 8 + 3] = y
    a[i * 8 + 5] = if i >= 422 { 6.0 } else { 10.0 }
    a[i * 8 + 6] = 0.8
    a[i * 8 + 7] = -0.2
  }
  a
}

///|
test "both printing grids must agree, including unselected lines" {
  let a = field_grid(0)
  let b = field_grid(22)
  let view : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  inspect(serial_pair(view, a, b, 2, 18, 22, 422), content="true")
  for
    cell in [
      0,
      1,
      16 * 8 + 3,
      30 * 8 + 5,
      200 * 8,
      400 * 8 + 2,
      421 * 8 + 1,
      422 * 8 + 1,
    ] {
    let old = b[cell]
    b[cell] = old + 3.0
    inspect(serial_pair(view, a, b, 2, 18, 22, 422), content="false")
    b[cell] = old
  }
  inspect(serial_pair(view, a, b, 2, 18, 22, 423), content="false")
  inspect(serial_pair(view, b, a, 2, 18, 22, -1), content="false")
  inspect(serial_pair(view, b, a, 2, 18, 22, 221), content="false")
  inspect(serial_pair(view, b, a, 2, 18, 22, 2147483647), content="false")
  b[422 * 8 + 1] = 165.0
  b[422 * 8 + 3] = 165.0
  inspect(serial_pair(view, a, b, 2, 18, 22, 422), content="false")
}

///|
test "two identical grids cannot self-authorize the body or a footer" {
  let a = field_grid(0)
  let view : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  for
    (cell, wrong) in [
      (0, 10.0),
      (1, 268.0),
      (3 * 8 + 1, 15.0),
      (50 * 8 + 1, 716.0),
      (300 * 8 + 5, 0.0),
      (312 * 8 + 2, 0.0),
      (312 * 8 + 4, 5.0),
    ] {
    let saved = a[cell]
    a[cell] = wrong
    inspect(serial_pair(view, a, a, 2, 18, 22, 422), content="false")
    a[cell] = saved
  }
  inspect(serial_pair(view, a, a, 2, 18, 22, 422), content="true")
}
