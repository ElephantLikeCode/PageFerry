///|
/// Find the contiguous cells whose baselines actually run through one
/// horizontal band. A tall glyph on the line below may extend into it.
/// Reject mixtures of columns, cells in reverse order and runs cut in
/// half. A range is a hint for an explicit visual check on the original
/// page. This routine cannot accept, move or write an annotation.
pub fn printed_line(
  grid : FixedArray[Double],
  box : FixedArray[Double],
) -> FixedArray[Int32] {
  if box.length() != 8 || grid.length() % 8 != 0 || grid.length() / 8 > 80000 {
    return []
  }
  for k in 0..<8 {
    if !box[k].is_finite() || box[k].abs() > 1000000.0 {
      return []
    }
  }
  let x = box[0]
  let y = box[5]
  let right = box[2]
  let h = box[1] - y
  if h < 5.0 ||
    h > 48.0 ||
    right - x < 4.0 * h ||
    right - x > 800.0 ||
    (box[0] - box[4]).abs() > 0.04 ||
    (box[1] - box[3]).abs() > 0.04 ||
    (box[2] - box[6]).abs() > 0.04 ||
    (box[5] - box[7]).abs() > 0.04 {
    return []
  }
  let mut first = -1
  let mut last = -1
  let mut edge = x
  let mut main = 0
  for i in 0..<(grid.length() / 8) {
    let a = 8 * i
    for k in a..<(a + 8) {
      if !grid[k].is_finite() || grid[k].abs() > 1000000.0 {
        return []
      }
    }
    let low = grid[a + 1]
    let l = grid[a]
    let r = grid[a + 2]
    if low < y - h ||
      low > y + h * 1.5 ||
      (l + r) * 0.5 < x ||
      (l + r) * 0.5 >= right {
      continue
    }
    let size = grid[a + 5]
    if (grid[a + 3] - low).abs() > 0.04 ||
      grid[a + 4].abs() > 0.04 ||
      r <= l ||
      r - l > 2.5 * h ||
      size <= 0.0 ||
      grid[a + 6] < 0.2 ||
      grid[a + 6] > 1.6 ||
      grid[a + 7] < -0.8 ||
      grid[a + 7] > 0.1 {
      return []
    }
    if low < y {
      // Only the tip of an unrelated tall glyph may enter from below.
      if low + size * grid[a + 6] > y + h * 0.62 {
        return []
      }
      continue
    }
    if low > box[1] {
      if low + size * grid[a + 7] < box[1] - h * 0.12 {
        return []
      }
      continue
    }
    if low < y + h * 0.04 ||
      low > y + h * 0.72 ||
      size < h * 0.46 ||
      size > h * 1.22 ||
      l < edge - h * 0.18 ||
      l - edge > h * 1.6 ||
      l < x - h * 0.12 ||
      r > right + h * 0.12 {
      return []
    }
    if first < 0 {
      if (l - x).abs() > h * 0.12 {
        return []
      }
      first = i
    } else if i != last + 1 {
      return []
    }
    last = i
    edge = r
    if size >= h * 0.74 {
      main += 1
    }
  }
  if first < 0 ||
    last - first < 7 ||
    last - first > 319 ||
    (edge - right).abs() > h * 0.12 ||
    main * 2 < last - first + 1 {
    return []
  }
  [first, last + 1]
}
