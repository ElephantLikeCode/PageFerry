///|
/// A hyphen that ends a line is not, by itself, a discretionary break.
/// Require two neighboring horizontal lines in one text column. Validate
/// both halves in PDF space, using em-relative distances at the break.
/// Indices include the first glyph, exclude the last, and refer to the
/// original PDF.js character grid. The grid and the selection never change.
pub fn printed_break(
  g : FixedArray[Double],
  left : Int32,
  dash : Int32,
  right : Int32,
  before : Int32,
  after : Int32,
) -> Bool {
  if g.length() % 8 != 0 ||
    left < 0 ||
    right > g.length() / 8 ||
    dash < left ||
    dash >= right ||
    before < 2 ||
    before > 24 ||
    after < 2 ||
    after > 24 ||
    dash - left < before ||
    right - dash - 1 < after ||
    dash - left > 260 ||
    right - dash > 260 {
    return false
  }
  let h = 8 * dash
  let em = g[h + 5]
  if !(em >= 0.5 && em <= 160.0) {
    return false
  }
  let lead = g[h + 1] - g[h + 9]
  let w = g[h + 2] - g[h]
  if !(lead >= 0.78 * em &&
    lead <= 1.82 * em &&
    w >= 0.13 * em &&
    w <= 0.78 * em &&
    g[h + 2] - g[h + 8] >= 8.0 * em &&
    g[h] - g[left * 8] >= 7.0 * em &&
    (g[left * 8] - g[h + 8]).abs() <= 2.4 * em &&
    (g[(right - 1) * 8 + 2] - g[h + 2]).abs() <= 5.0 * em) {
    return false
  }
  for i = dash - before; i <= dash + after; i = i + 1 {
    let k = i * 8
    for j in 0..<6 {
      if !(g[k + j].abs() < 50000.0) {
        return false
      }
    }
    if !((g[k + 5] - em).abs() <= 0.07 * em &&
      g[k + 4].abs() <= 0.02 * em &&
      (g[k + 3] - g[k + 1]).abs() <= 0.02 * em &&
      g[k + 2] > g[k] &&
      g[k + 2] - g[k] <= 1.4 * em) {
      return false
    }
    if i != dash - before &&
      i != dash + 1 &&
      (!same_run(g, k - 8, k) || (g[k] - g[k - 6]).abs() > 0.17 * em) {
      return false
    }
  }
  true
}
