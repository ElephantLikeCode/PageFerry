///|
/// A large inline operator can be drawn from its top downwards, while
/// font metrics put the estimated center *above* its visible ink. Only
/// consider a character whose entire width the reader already marked.
/// The adapter checks spelling, adjacency, and reads back the full range.
fn hanging_cell(g : FixedArray[Double], i : Int32, unit : Double) -> Bool {
  let k = i * 8
  let size = g[k + 5]
  let gap = g[k] - g[k - 6]
  let jump = g[k + 1] - g[k - 7]
  let width = g[k + 2] - g[k]
  size * unit >= 4.0 &&
  size * unit <= 32.0 &&
  (g[k - 3] - size).abs() <= 0.035 * size &&
  g[k + 4].abs() <= 0.001 &&
  g[k - 4].abs() <= 0.001 &&
  (g[k + 3] - g[k + 1]).abs() <= 0.001 &&
  (g[k - 5] - g[k - 7]).abs() <= 0.001 &&
  g[k + 6] >= 0.55 &&
  g[k + 6] <= 0.95 &&
  g[k + 7] >= -0.38 &&
  g[k + 7] <= -0.10 &&
  width >= 0.45 * size &&
  width <= 1.6 * size &&
  gap >= 0.04 * size &&
  gap <= 0.80 * size &&
  jump >= 0.62 * size &&
  jump <= 0.86 * size
}

///|
/// Project only the final operator. Do not extend the entire line to
/// the operator's height. Return no correction if the two local frames
/// differ, if a neighboring cell touches the projected box, or if the
/// original right boundary leaves room for interpretation.
pub fn terminal_operator(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  index : Int32,
  at : Int32,
  saved : FixedArray[Double],
  unit : Double,
  left : FixedArray[Int32],
  right : FixedArray[Int32],
) -> FixedArray[Double] {
  if !unit.is_finite() ||
    unit < 0.1 ||
    unit > 10.0 ||
    saved.length() != 8 ||
    !horizontal(saved, 0) ||
    old.length() % 8 != 0 ||
    fresh.length() % 8 != 0 ||
    old.length() > 960000 ||
    fresh.length() > 960000 ||
    index < 1 ||
    index >= old.length() / 8 ||
    at < 1 ||
    at >= fresh.length() / 8 ||
    !hanging_cell(old, index, unit) ||
    !hanging_cell(fresh, at, unit) {
    return []
  }
  let a = index * 8
  let b = at * 8
  let em = old[a + 5]
  let size = fresh[b + 5]
  let width = (old[a + 2] - old[a]) / em
  let top = (saved[1] - old[a + 1]) / em
  let bottom = (old[a + 1] - saved[5]) / em
  if !((size - em).abs() <= 0.06 * em &&
    (width - (fresh[b + 2] - fresh[b]) / size).abs() <= 0.025 &&
    ((old[a + 1] - old[a - 7]) / em - (fresh[b + 1] - fresh[b - 7]) / size).abs() <=
    0.04 &&
    (old[a + 2] - saved[2]).abs() * unit <= 0.035 &&
    saved[0] < old[a - 8] &&
    top >= -0.01 &&
    top <= 0.85 &&
    bottom >= 0.86 &&
    bottom <= 1.50) {
    return []
  }
  if !same_operator_ink(left, right) {
    return []
  }
  // Prefer a box that also encloses the font's reported center. When
  // that would touch another row, use the proven ink bounds on a local
  // grid for this one glyph. The immutable input layouts never change.
  for mode in 0..<4 {
    let narrow = mode >= 2
    let mut good = true
    let mut out : FixedArray[Double] = []
    let membership = FixedArray::make(1, -1)
    for side in 0..<2 {
      let cells = if side == 0 { old } else { fresh }
      let i = if side == 0 { index } else { at }
      let k = i * 8
      let g = if narrow { cells.copy() } else { cells }
      if narrow {
        g[k + 6] = 0.0
        g[k + 7] = -1.0
      }
      // A projected subscript can touch the side bearing. Both
      // annotation-free masks have an empty outermost pixel column.
      // Only use that measured clearance after trying the full width.
      let inset = if mode % 2 == 0 { 0.0 } else { (g[k + 2] - g[k]) / 64.0 }
      let x = g[k] + inset
      let right = g[k + 2] - inset
      // Keep the font center off the edge even with rounded quads and
      // a different ascent estimate in a second PDF reader.
      let h = (g[k + 6] + g[k + 7]) * 0.5 + 0.10
      // Excess blank padding on the stored mark may span another line
      // after reflow. The observed symbol itself occupies one em.
      let height = if narrow { 0.05 } else { h }
      let hi = g[k + 1] + g[k + 5] * height
      let lo = g[k + 1] - g[k + 5] * 1.025
      out = [x, hi, right, hi, x, lo, right, lo]
      if !horizontal(out, 0) ||
        !contains_only(g, i, 1, out, 0.05 / unit, membership) {
        good = false
        break
      }
    }
    if good {
      return out
    }
  }
  []
}

///|
/// Compare two annotation-free raster crops sampled at 64 columns and
/// 64 rows per em. The first and last 16 rows are blank guards. Only
/// a single, well isolated, one-em-tall operator is supported. An empty
/// crop, neighboring line, clipped sum or incompatible raster abstains.
fn same_operator_ink(
  left : FixedArray[Int32],
  right : FixedArray[Int32],
) -> Bool {
  if left.length() != 6144 || right.length() != 6144 {
    return false
  }
  let mut count = 0
  let mut diff = 0
  for y in 0..<96 {
    let mut first = 0
    let mut second = 0
    for x in 0..<64 {
      let i = 64 * y + x
      let a = left[i]
      let b = right[i]
      if (a != 0 && a != 1) || (b != 0 && b != 1) {
        return false
      }
      if a + b > 0 && (x == 0 || x == 63 || y < 15 || y > 80) {
        return false
      }
      first += a
      second += b
      if a != b {
        diff += 1
      }
    }
    if y >= 17 && y <= 78 && (first == 0 || second == 0) {
      return false
    }
    count += first + second
  }
  count >= 300 && count <= 4800 && 20 * diff <= count
}
