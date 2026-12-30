///|
fn two_columns() -> FixedArray[Double] {
  let g = FixedArray::make(8 * 722, 0.0)
  for i in 2..<722 {
    let u = (i - 2) % 360
    let x = (if i < 362 { 131.0 } else { 308.0 }) + (u % 30).to_double() * 5.3
    let y = 602.0 - (u / 30).to_double() * 9.0
    g[8 * i] = x
    g[8 * i + 1] = y
    g[8 * i + 2] = x + 5.0
    g[8 * i + 3] = y
    g[8 * i + 5] = 9.0
  }
  g
}

///|
test "a right column can change without giving it rights over the left" {
  let a = two_columns()
  let b = two_columns()
  let v : FixedArray[Double] = [0.0, 0.0, 612.0, 792.0]
  inspect(continuous_section(v, a, b, 2, 452, 722, 722), content="362")
  for ix in [2 * 8, 200 * 8 + 1, 361 * 8 + 5, 362 * 8, 692 * 8] {
    let old = b[ix]
    b[ix] = old - 4.5
    inspect(continuous_section(v, a, b, 2, 452, 722, 722), content="-1")
    b[ix] = old
  }
  inspect(continuous_section(v, a, b, 2, 362, 722, 722), content="-1")
  inspect(continuous_section(v, a, b, 2, 452, 722, 723), content="-1")
  inspect(continuous_section(v, a, b, 2, -1, 722, 722), content="-1")
  b[702 * 8 + 1] = 0.0 / 0.0
  inspect(continuous_section(v, a, b, 2, 452, 722, 722), content="-1")
}
