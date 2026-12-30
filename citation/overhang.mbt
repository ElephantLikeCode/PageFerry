///|
/// Project an existing right overhang when the last two text units
/// occupy *one* glyph. A whole line can move across a gutter, so the
/// distance between columns is less informative than the relative
/// positions of every cell in the line and on either side of it.
///
/// Call only for a verified, unique text match with identical visible
/// text and a terminal ligature. Does not choose a match or a page.
/// All coordinates are PDF user units. A refusal returns no points.
pub fn ligature_quad(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  start : Int32,
  stop : Int32,
  at : Int32,
  saved : FixedArray[Double],
  draw : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  if !unit.is_finite() ||
    unit < 0.1 ||
    unit > 10.0 ||
    old.length() % 8 != 0 ||
    fresh.length() % 8 != 0 ||
    old.length() / 8 > 80000 ||
    fresh.length() / 8 > 80000 ||
    start < 4 ||
    at < 4 ||
    stop <= start ||
    stop > old.length() / 8 - 4 ||
    stop - start < 8 ||
    stop - start > 440 ||
    at > fresh.length() / 8 - 4 - (stop - start) ||
    saved.length() != 8 ||
    draw.length() != 8 ||
    !horizontal(saved, 0) ||
    !horizontal(draw, 0) {
    return []
  }
  let n = stop - start
  if !equal_grid(old, stop - 2, old, stop - 1, 1) ||
    !equal_grid(fresh, at + n - 2, fresh, at + n - 1, 1) {
    return []
  }
  let dx = fresh[8 * at] - old[8 * start]
  let dy = fresh[8 * at + 1] - old[8 * start + 1]
  let em = old[8 * start + 5]
  if !(em * unit >= 4.0 &&
    em * unit <= 36.0 &&
    dx.abs() * unit <= 1440.0 &&
    dy.abs() * unit <= 1440.0) {
    return []
  }
  for i in 0..<(n + 8) {
    let a = 8 * (start - 4 + i)
    let b = 8 * (at - 4 + i)
    for j in 0..<8 {
      let offset = if j == 0 || j == 2 {
        dx
      } else if j == 1 || j == 3 {
        dy
      } else {
        0.0
      }
      let tolerance = if j < 6 { 0.035 / unit } else { 0.003 }
      if !old[a + j].is_finite() ||
        !fresh[b + j].is_finite() ||
        (fresh[b + j] - old[a + j] - offset).abs() > tolerance {
        return []
      }
    }
    if i >= 4 && i < n + 4 {
      if old[a + 4].abs() >= 0.001 ||
        fresh[b + 4].abs() >= 0.001 ||
        old[a + 2] <= old[a] ||
        fresh[b + 2] <= fresh[b] ||
        (old[a + 5] - em).abs() * unit > 0.035 ||
        (old[a + 1] - old[8 * start + 1]).abs() * unit > 0.035 ||
        (old[a + 1] - old[a + 3]).abs() * unit > 0.01 ||
        (fresh[b + 1] - fresh[b + 3]).abs() * unit > 0.01 ||
        old[a] < saved[0] - 0.04 / unit ||
        old[a + 2] > old[8 * stop - 6] + 0.04 / unit {
        return []
      }
    }
  }
  // Exclude a partial selection from a longer ligature and any
  // unselected continuation on the same baseline.
  if (old[8 * stop + 1] - old[8 * stop - 7]).abs() < em * 0.8 ||
    (saved[0] - old[8 * start]).abs() * unit > 0.04 ||
    (draw[2] - fresh[8 * (at + n) - 6]).abs() * unit > 0.04 {
    return []
  }
  let shifted = FixedArray::make(8, 0.0)
  for i in 0..<8 {
    shifted[i] = saved[i] + (if i % 2 == 0 { dx } else { dy })
  }
  let right = shifted[2] - draw[2]
  let h = shifted[1] - shifted[5]
  if !horizontal(shifted, 0) ||
    right < 0.1 * em ||
    right > 0.4 * em ||
    h < em * 0.65 ||
    h > em * 1.4 ||
    (shifted[0] - draw[0]).abs() * unit > 0.04 ||
    (shifted[1] - draw[1]).abs() * unit > 0.6 ||
    (shifted[5] - draw[5]).abs() * unit > 0.6 {
    return []
  }
  let membership = FixedArray::make(n, -1)
  if !contains_only(old, start, n, saved, 0.05 / unit, membership) ||
    !contains_only(fresh, at, n, shifted, 0.05 / unit, membership) {
    return []
  }
  shifted
}
