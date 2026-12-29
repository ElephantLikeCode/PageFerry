///|
/// Check the complete footprint of three common text-marker styles.
/// All modes use the actual selection on the unchanged page. A rejected
/// appearance never changes the selected text or the chosen location.
/// 0 = inset curve, 1 = whole-unit colour band, 2 = bottom underline.
pub fn marker_band(
  mode : Int32,
  q : FixedArray[Double],
  rect : FixedArray[Double],
  data : FixedArray[Double],
) -> Bool {
  let n = q.length() / 8
  let stride = if mode == 0 { 42 } else { 4 }
  if mode < 0 ||
    mode > 2 ||
    n == 0 ||
    n > 80 ||
    q.length() != n * 8 ||
    rect.length() != 4 ||
    data.length() != n * stride {
    return false
  }
  for v in q {
    if !(v.abs() <= 15000.0) {
      return false
    }
  }
  for v in rect {
    if !(v.abs() <= 15005.0) {
      return false
    }
  }
  for v in data {
    if !(v.abs() <= 15005.0) {
      return false
    }
  }
  let mut left = 16000.0
  let mut right = -16000.0
  let mut bottom = 16000.0
  let mut top = -16000.0
  let mut size = 0.0
  for i in 0..<n {
    let j = i * 8
    let a = i * stride
    let x = q[j]
    let z = q[j + 1]
    let u = q[j + 2]
    let b = q[j + 5]
    let y = if z > b { z } else { b }
    let v = if z > b { b } else { z }
    let h = y - v
    if z != q[j + 3] ||
      b != q[j + 7] ||
      !((x == q[j + 4] && u == q[j + 6]) || (x == q[j + 6] && u == q[j + 4])) ||
      h < 1.0 ||
      h > 130.0 ||
      u - x < 0.2 ||
      u - x > 4800.0 {
      return false
    }
    if x < left {
      left = x
    }
    if u > right {
      right = u
    }
    if v < bottom {
      bottom = v
    }
    if y > top {
      top = y
    }
    if h > size {
      size = h
    }
    if mode == 0 {
      // One radius per line. Its lateral overhang is a third of
      // the radius. Check every tangent and both control points.
      let r = y - data[a + 1]
      if !(r >= h * 0.025 && r <= h * 0.34 && r * 1.33 < u - x) {
        return false
      }
      let l = x - r / 3.0
      let e = u + r / 3.0
      let g = 0.5522847498307936 * r
      let arc : FixedArray[Double] = [
        l,
        y - r,
        l,
        v + r,
        l,
        v + r,
        l,
        v + r - g,
        l + r - g,
        v,
        l + r,
        v,
        e - r,
        v,
        e - r,
        v,
        e - r + g,
        v,
        e,
        v + r - g,
        e,
        v + r,
        e,
        y - r,
        e,
        y - r,
        e,
        y - r + g,
        e - r + g,
        y,
        e - r,
        y,
        l + r,
        y,
        l + r,
        y,
        l + r - g,
        y,
        l,
        y - r + g,
        l,
        y - r,
      ]
      for k in 0..<42 {
        if (arc[k] - data[a + k]).abs() > 0.006 {
          return false
        }
      }
    } else if mode == 1 {
      for k in 0..<4 {
        let number = data[a + k]
        if number.to_int().to_double() != number {
          return false
        }
      }
      // This style rounds each edge out to a whole PDF point.
      if !(data[a] <= x &&
        x - data[a] < 1.0 &&
        data[a + 1] <= v &&
        v - data[a + 1] < 1.0 &&
        data[a] + data[a + 2] >= u &&
        data[a] + data[a + 2] - u < 1.0 &&
        data[a + 1] + data[a + 3] >= y &&
        data[a + 1] + data[a + 3] - y < 1.0) {
        return false
      }
    } else if (data[a] - x).abs() > 0.001 ||
      (data[a + 1] - v).abs() > 0.001 ||
      (data[a + 2] - u).abs() > 0.001 ||
      (data[a + 3] - v).abs() > 0.001 {
      return false
    }
  }
  let limit = if mode == 0 { 0.01 } else { size * 0.35 + 1.0 }
  for
    delta in [left - rect[0], bottom - rect[1], rect[2] - right, rect[3] - top] {
    if delta < -0.005 || delta > limit {
      return false
    }
  }
  true
}
