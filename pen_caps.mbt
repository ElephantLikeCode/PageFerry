///|
/// Check a passive, horizontal markup path against the actual selection.
/// The caller has already parsed the operators and checked colours and
/// resource dictionaries. One width is shared or a width precedes each line. Lines have
/// sixteen numbers for a capsule or four for a straight underline.
/// The PDF object and its path are often rounded to different precision.
pub fn selection_outline(
  fill : Bool,
  quad : FixedArray[Double],
  rect : FixedArray[Double],
  path : FixedArray[Double],
) -> Bool {
  let lines = quad.length() / 8
  let stride = if fill { 16 } else { 4 }
  let separate = lines > 1 && path.length() == (stride + 1) * lines
  if lines == 0 ||
    lines > 80 ||
    quad.length() % 8 != 0 ||
    rect.length() != 4 ||
    (!separate && path.length() != 1 + stride * lines) {
    return false
  }
  for z in quad {
    if !(z.abs() <= 15000.0) {
      return false
    }
  }
  for z in path {
    if !(z.abs() <= 15100.0) {
      return false
    }
  }
  let mut left = 16000.0
  let mut right = -16000.0
  let mut top = -16000.0
  let mut bottom = 16000.0
  let mut witnessed = false
  for i in 0..<lines {
    let q = 8 * i
    let x = quad[q]
    let y = quad[q + 1]
    let u = quad[q + 2]
    let v = quad[q + 5]
    let h = y - v
    if x != quad[q + 4] ||
      y != quad[q + 3] ||
      u != quad[q + 6] ||
      v != quad[q + 7] ||
      !(h >= 1.0 && h <= 112.0 && u - x >= 0.3 && u - x <= 5000.0) {
      return false
    }
    let radius = h * 0.23570226039551584
    // Different font sizes may trigger a width change at a line break.
    let k = 1 + stride * i + (if separate { i } else { 0 })
    let width = if separate { path[k - 1] } else { path[0] }
    if !(width >= 0.05 && width <= 7.5) {
      return false
    }
    let nominal = h / 16.0
    if (width - nominal).abs() <= 0.004 {
      witnessed = true
    } else if separate ||
      !fill ||
      width < nominal * 0.5 ||
      width > nominal * 2.0 {
      return false
    }
    let extra = if fill { nominal * 0.5 } else { nominal }
    if x - radius - extra < left {
      left = x - radius - extra
    }
    if u + radius + extra > right {
      right = u + radius + extra
    }
    if y + extra > top {
      top = y + extra
    }
    if v - extra < bottom {
      bottom = v - extra
    }
    if fill {
      let cap : FixedArray[Double] = [
        x,
        v,
        x - radius,
        v + radius,
        x - radius,
        y - radius,
        x,
        y,
        u,
        y,
        u + radius,
        y - radius,
        u + radius,
        v + radius,
        u,
        v,
      ]
      for j in 0..<16 {
        if (path[k + j] - cap[j]).abs() > 0.01 {
          return false
        }
      }
    } else {
      let base = v + h / 7.0
      if (path[k] - x).abs() > 0.01 ||
        (path[k + 2] - u).abs() > 0.01 ||
        (path[k + 1] - base).abs() > 0.01 ||
        (path[k + 3] - base).abs() > 0.01 {
        return false
      }
    }
  }
  witnessed &&
  (rect[0] - left).abs() <= 0.015 &&
  (rect[1] - bottom).abs() <= 0.015 &&
  (rect[2] - right).abs() <= 0.015 &&
  (rect[3] - top).abs() <= 0.015
}
