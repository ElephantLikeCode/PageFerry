///|
/// A heading in the running title may describe a LATER column. Even
/// when the bodies agree up to the next heading, the following column
/// must not paint on top of the passage. The caller independently
/// checks text, heading boundaries and every operator on both pages.
fn column_prefix(
  view : FixedArray[Double],
  grid : FixedArray[Double],
  body : Int32,
  stop : Int32,
  end : Int32,
) -> Int32 {
  if view.length() != 4 ||
    grid.length() % 8 != 0 ||
    grid.length() > 16000 * 8 ||
    body < 1 ||
    stop <= body + 240 ||
    end <= stop + 40 ||
    end > grid.length() / 8 {
    return -1
  }
  let l = view[0]
  let w = view[2] - l
  let axis = grid[stop * 8]
  if !(w >= 240.0 && w <= 1250.0 && axis >= l + 0.43 * w && axis <= l + 0.7 * w) {
    return -1
  }
  let mut split = -1
  let mut last = grid[body * 8 + 1]
  let mut top = last
  for i in body..<end {
    let j = i * 8
    let x = grid[j]
    let y = grid[j + 1]
    let right = grid[j + 2]
    let em = grid[j + 5]
    if !(x >= l &&
      right > x &&
      right < view[2] &&
      em > 4.0 &&
      y >= view[1] &&
      y < view[3]) {
      return -1
    }
    if split < 0 && x >= axis - 0.35 {
      split = i
      if i - body < 160 ||
        stop - i < 32 ||
        y - last < 6.0 * em ||
        (y - top).abs() > 3.0 * em {
        return -1
      }
      last = y
      top = y
    }
    if split < 0 {
      if right + 0.42 * em >= axis {
        return -1
      }
    } else if x < axis - 0.35 {
      return -1
    }
    if y > last + em * 0.6 || y > top + em {
      return -1
    }
    last = y
  }
  split
}

///|
/// The full pages, including the changed material, have already passed
/// serialLayout separately. Only the common prefix may carry a mark.
#export_name("continuousSection")
pub fn continuous_section(
  view : FixedArray[Double],
  a : FixedArray[Double],
  b : FixedArray[Double],
  body : Int32,
  stop : Int32,
  stop_a : Int32,
  stop_b : Int32,
) -> Int32 {
  let n = column_prefix(view, a, body, stop, stop_a)
  if n < 0 || n != column_prefix(view, b, body, stop, stop_b) {
    return -1
  }
  for i in body..<n {
    let k = i * 8
    if !((a[k] - b[k]).abs() <= 0.35 &&
      (a[k + 2] - b[k + 2]).abs() <= 0.35 &&
      (a[k + 1] - b[k + 1]).abs() <= 0.08 &&
      (a[k + 3] - b[k + 3]).abs() <= 0.08 &&
      (a[k + 5] - b[k + 5]).abs() <= 0.04 &&
      (a[k + 6] - b[k + 6]).abs() <= 0.01 &&
      (a[k + 7] - b[k + 7]).abs() <= 0.01) {
      return -1
    }
  }
  n
}
