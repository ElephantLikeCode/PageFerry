///|
/// Annual editions sometimes print a date beside the section label.
/// A running date does not establish equivalence. Test the complete
/// reading field of a text-only page, including the unselected lines.
/// Index 0 is the printed folio, not the first line of the body.
fn serial_layout(
  area : FixedArray[Double],
  g : FixedArray[Double],
  first : Int32,
  section : Int32,
  body : Int32,
  end : Int32,
) -> Bool {
  if area.length() != 4 ||
    g.length() % 8 != 0 ||
    g.length() > 16000 * 8 ||
    first < 1 ||
    first > 5 ||
    section < first + 12 ||
    section > first + 120 ||
    body < section + 2 ||
    body > section + 96 ||
    end < body + 300 ||
    end > g.length() / 8 {
    return false
  }
  let l = area[0]
  let b = area[1]
  let w = area[2] - l
  let h = area[3] - b
  if !(l.abs() < 5000.0 &&
    b.abs() < 5000.0 &&
    w > 240.0 &&
    w < 1250.0 &&
    h > w &&
    h < 1700.0) {
    return false
  }
  let foot = g[1] - b
  let title = g[8 * first + 1] - b
  if !(foot > h * 0.03 &&
    foot < h * 0.15 &&
    title > h * 0.74 &&
    title < h * 0.99) {
    return false
  }
  let mut high = 0
  let mut low = 0
  for i in 0..<end {
    let k = i * 8
    let x = g[k] - l
    let y = g[k + 1] - b
    let ex = g[k + 2] - l
    let em = g[k + 5]
    if !(em >= 4.0 &&
      em <= 32.0 &&
      g[k + 4].abs() < 0.02 &&
      (g[k + 3] - g[k + 1]).abs() < 0.02 &&
      ex > x &&
      x > 0.0 &&
      ex < w &&
      ex - x < 2.7 * em &&
      g[k + 6] > 0.0 &&
      g[k + 6] <= 1.0 &&
      g[k + 7] < 0.0 &&
      g[k + 7] >= -0.4) {
      return false
    }
    if i < first {
      if !((y - foot).abs() < 0.1 && x > w * 0.28 && ex < w * 0.72) {
        return false
      }
    } else if i < body {
      if !((y - title).abs() < 0.25) {
        return false
      }
    } else {
      if !(y < title - 0.9 * em && y > foot + 0.65 * em) {
        return false
      }
      if y > h * 0.55 {
        high += 1
      }
      if y < h * 0.45 {
        low += 1
      }
    }
  }
  // Optional imposition marks may lie below the entire text field or
  // vertically in its outer margin. They must never enter a reading row.
  for i in end..<(g.length() / 8) {
    let k = i * 8
    let x = g[k] - l
    let y = g[k + 1] - b
    let ex = g[k + 2] - l
    let ey = g[k + 3] - b
    let em = g[k + 4].abs() + g[k + 5].abs()
    if !(x >= 0.0 &&
      x <= w &&
      y >= 0.0 &&
      y <= h &&
      ex >= 0.0 &&
      ex <= w &&
      ey >= 0.0 &&
      ey <= h &&
      em > 0.0 &&
      em <= 9.0) {
      return false
    }
    let horizontal = y < h * 0.055 &&
      ey < h * 0.055 &&
      y + em < foot &&
      ey + em < foot &&
      (y - ey).abs() < 0.1
    let side = x < w * 0.05 &&
      ex < w * 0.05 &&
      (x - ex).abs() < 0.1 &&
      y < 0.2 * h &&
      ey < 0.2 * h
    if !horizontal && !side {
      return false
    }
  }
  high >= 96 && low >= 96
}

///|
/// The caller also checks the unnormalised strings, paragraph and line
/// boundaries, section, print sequence, content operations, competing
/// copies and the final reversible selection. An exact anchor alone is
/// insufficient. Tolerances are in points, not fractions of page size.
#export_name("serialLayout")
pub fn serial_pair(
  area : FixedArray[Double],
  a : FixedArray[Double],
  b : FixedArray[Double],
  first : Int32,
  section : Int32,
  body : Int32,
  end : Int32,
) -> Bool {
  if !serial_layout(area, a, first, section, body, end) ||
    !serial_layout(area, b, first, section, body, end) {
    return false
  }
  for i in 0..<end {
    let k = i * 8
    // Dates may advance within a header. Their placement and font
    // still have to agree. Heading length has already been checked.
    let shift = if i >= first && i < section { 1.0 } else { 0.5 }
    if !((a[k] - b[k]).abs() <= shift &&
      (a[k + 2] - b[k + 2]).abs() <= shift &&
      (a[k + 1] - b[k + 1]).abs() <= 0.08 &&
      (a[k + 3] - b[k + 3]).abs() <= 0.08 &&
      (a[k + 5] - b[k + 5]).abs() <= 0.04) {
      return false
    }
  }
  true
}
