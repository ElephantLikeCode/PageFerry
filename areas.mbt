///|
/// A rectangular selection may cross a column whose glyphs occur in the
/// middle of another column's PDF stream. Return the exact covered runs,
/// never a bounding span through the middle. Intended for explicit picks only.
pub fn covered_runs(
  grid : FixedArray[Double],
  areas : FixedArray[Double],
) -> Array[Span] {
  let n = areas.length() / 8
  if n == 0 ||
    n > 256 ||
    areas.length() % 8 != 0 ||
    grid.length() % 8 != 0 ||
    grid.length() / 8 > 3000000 / n {
    return []
  }
  let seen = Array::make(n, false)
  let result : Array[Span] = []
  let mut first = -1
  let count = grid.length() / 8
  for i = 0; i < count; i = i + 1 {
    let k = i * 8
    let scale = (grid[k + 6] + grid[k + 7]) * 0.5
    let x = (grid[k] + grid[k + 2]) * 0.5 + grid[k + 4] * scale
    let y = (grid[k + 1] + grid[k + 3]) * 0.5 + grid[k + 5] * scale
    let mut hit = false
    for j = 0; j < n; j = j + 1 {
      if inside(areas, j * 8, x, y) {
        seen[j] = true
        hit = true
      }
    }
    if hit && first < 0 {
      first = i
    } else if !hit && first >= 0 {
      result.push({ page: 0, start: first, end: i, })
      if result.length() > 128 {
        return []
      }
      first = -1
    }
  }
  if first >= 0 {
    result.push({ page: 0, start: first, end: count, })
  }
  if result.length() > 128 || seen.contains(false) {
    []
  } else {
    result
  }
}
