///|
/// A proposed string of numbers still has to occupy a margin in *real*
/// PDF coordinates. Every number must be horizontal, outside the paragraph
/// and share an edge with the other numbers. A vertical index, a row
/// number in a short table or an inline price is not enough. No marked
/// glyph is discarded from the actual PDF or from its returned positions.
pub fn line_number_column(
  grid : FixedArray[Double],
  box : FixedArray[Double],
  runs : Array[Int32],
) -> Bool {
  let count = runs.length() / 3
  if count < 4 ||
    count > 78 ||
    runs.length() != 3 * count ||
    grid.length() % 8 != 0 ||
    grid.length() < 8 * 144 ||
    grid.length() > 8 * 48000 ||
    box.length() != 4 ||
    !(box[2] > box[0] && box[3] > box[1]) {
    return false
  }
  let delta = runs[5] - runs[2]
  if delta != 1 && delta != 5 && delta != 10 {
    return false
  }
  if delta == 1 && count < 18 {
    return false
  }
  let width = box[2] - box[0]
  let height = box[3] - box[1]
  let mut aligned_left = true
  let mut aligned_right = true
  let mut margin_left = true
  let mut margin_right = true
  let mut x0 = 0.0
  let mut x1 = 0.0
  let mut last = 0.0
  let mut first = 0.0
  let mut paragraphs = 0
  let mut long_lines = 0
  for j = 0; j < count; j = j + 1 {
    let pos = j * 3
    let lo = runs[pos]
    let hi = runs[pos + 1]
    let number = runs[pos + 2]
    if lo < 0 ||
      hi <= lo ||
      hi > grid.length() / 8 ||
      hi - lo > 5 ||
      number < 1 ||
      number > 99999 ||
      number % delta != 0 ||
      (j > 0 && (lo < runs[pos - 2] || number - runs[pos - 1] != delta)) {
      return false
    }
    let start = grid[8 * lo]
    let end = grid[8 * (hi - 1) + 2]
    let y = grid[8 * lo + 1]
    let em = grid[8 * lo + 5]
    if !(em >= 3.0 &&
      em < 40.0 &&
      start >= box[0] &&
      end > start &&
      end <= box[2] &&
      y >= box[1] &&
      y <= box[3]) {
      return false
    }
    for i = lo; i < hi; i = i + 1 {
      let z = i * 8
      if !((grid[z + 1] - y).abs() < 0.1 * em &&
        (grid[z + 3] - y).abs() < 0.1 * em &&
        grid[z] >= start &&
        grid[z + 2] <= end + 0.1 &&
        grid[z + 2] > grid[z] &&
        grid[z + 4].abs() < em * 0.06 &&
        (grid[z + 5] - em).abs() < 0.1 * em) {
        return false
      }
    }
    if end > box[0] + width * 0.2 {
      margin_left = false
    }
    if start < box[2] - width * 0.2 {
      margin_right = false
    }
    if !margin_left && !margin_right {
      return false
    }
    if j == 0 {
      x0 = start
      x1 = end
      first = y
    } else {
      if (x0 - start).abs() > 1.15 {
        aligned_left = false
      }
      if (x1 - end).abs() > 1.15 {
        aligned_right = false
      }
      let line = (last - y) / delta.to_double()
      if !(line > em * 0.78 && line < em * 3.1) {
        return false
      }
    }
    last = y
    let mut nearest = width
    let mut letters = 0
    for k = 0; k < grid.length(); k = k + 8 {
      if k >= lo * 8 && k < hi * 8 {
        continue
      }
      if (grid[k + 1] - y).abs() > em * 0.68 {
        continue
      }
      let gap = if margin_left { grid[k] - end } else { start - grid[k + 2] }
      if gap < em * 0.6 {
        return false
      }
      nearest = nearest.min(gap)
      if grid[k + 5] > em * 0.65 && grid[k + 5] < em * 1.72 {
        letters += 1
      }
    }
    if letters >= 16 && nearest < em * 6.5 {
      paragraphs += 1
    }
    if letters >= 40 && nearest < em * 6.5 {
      long_lines += 1
    }
  }
  (aligned_left || aligned_right) &&
  first - last >= height * 0.22 &&
  paragraphs * 2 >= count &&
  long_lines * 3 >= count
}
