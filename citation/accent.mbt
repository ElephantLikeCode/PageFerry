///|
/// TeX can emit the accent first. In that case the first emitted
/// character is not the beginning of the visible run. Only use the
/// base letter when both PDFs preserve this two-glyph arrangement.
fn raised_accent_pair(
  g : FixedArray[Double],
  at : Int32,
  unit : Double,
) -> Bool {
  if g.length() % 8 != 0 || at < 0 || at >= g.length() / 8 - 1 {
    return false
  }
  let k = at * 8
  let em = g[k + 5]
  let lift = g[k + 1] - g[k + 9]
  let left = g[k] - g[k + 8]
  let right = g[k + 10] - g[k + 2]
  em * unit >= 4.0 &&
  em * unit <= 32.0 &&
  (g[k + 13] - em).abs() <= em * 0.02 &&
  (g[k + 3] - g[k + 1]).abs() * unit < 0.01 &&
  (g[k + 11] - g[k + 9]).abs() * unit < 0.01 &&
  g[k + 4].abs() <= 0.001 &&
  g[k + 12].abs() <= 0.001 &&
  lift >= em * 0.10 &&
  lift <= em * 0.6 &&
  left > 0.06 / unit &&
  left <= em * 0.50 &&
  right >= -0.01 / unit &&
  right <= em * 0.50 &&
  g[k + 2] - g[k] >= em * 0.20 &&
  g[k + 10] - g[k + 8] <= em * 1.25
}

///|
/// Check the opening edge only. The operator, both annotation-free
/// pixel crops, the full candidate and the exported box still need
/// independent validation. Never treat an arbitrary overlap as a hat.
pub fn accented_origin(
  old : FixedArray[Double],
  new_grid : FixedArray[Double],
  from : Int32,
  to : Int32,
  left : String,
  right : String,
  x : Double,
  unit : Double,
) -> Bool {
  if !(unit >= 0.1 && unit <= 10.0) ||
    left.length() != 2 ||
    left != right ||
    left[1] < 'a' ||
    left[1] > 'z' ||
    !raised_accent_pair(old, from, unit) ||
    !raised_accent_pair(new_grid, to, unit) {
    return false
  }
  match left[0] {
    'ˆ' | '˜' | 'ˉ' | 'ˇ' | '¨' | '^' => ()
    _ => return false
  }
  let k = 8 * from
  let j = 8 * to
  if !((old[k + 8] - x).abs() * unit <= 0.06) {
    return false
  }
  for offset in [0, 1, 2, 3, 5, 8, 9, 10, 11, 13] {
    let base = match offset {
      5 | 13 => 0.0
      0 | 2 | 8 | 10 => old[k + 8] - new_grid[j + 8]
      _ => old[k + 9] - new_grid[j + 9]
    }
    if !((old[k + offset] - new_grid[j + offset] - base).abs() * unit <= 0.03) {
      return false
    }
  }
  true
}
