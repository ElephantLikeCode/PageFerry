///|
/// Bounds for filled pen paths in a clipped and translated form.
/// Each vertex is a triple (start flag, x, y). Each subpath is closed
/// implicitly. Account for its area separately so reversed paths do
/// not hide a large fill by cancelling each other. Further pixel proof
/// on the whole page is necessary for overdraw and self-intersection.
/// No points outside the declared form or the receiving sheet.
pub fn pen_window(
  size : FixedArray[Double],
  points : FixedArray[Double],
) -> Array[Double] {
  if size.length() != 8 ||
    points.length() % 3 != 0 ||
    points.length() < 9 ||
    points.length() > 240000 {
    return []
  }
  let (w, h) = (size[0], size[1])
  let (sx, sy) = (size[2], size[3])
  let (tx, ty) = (size[4], size[5])
  let (width, height) = (size[6], size[7])
  if !(w >= 90.0 &&
    h >= 90.0 &&
    w <= 2500.0 &&
    h <= 2500.0 &&
    (sx - 1.0).abs() <= 0.00001 &&
    (sy - 1.0).abs() <= 0.00001 &&
    tx >= 0.0 &&
    ty >= 0.0 &&
    width > 0.0 &&
    height > 0.0 &&
    tx + sx * width <= w &&
    ty + sy * height <= h) {
    return []
  }
  let mut l = w
  let mut b = h
  let mut r = 0.0
  let mut t = 0.0
  let mut all = 0.0
  let mut path = 0.0
  let mut count = 0
  let mut paths = 0
  let mut a = 0.0
  let mut u = 0.0
  let mut c = 0.0
  let mut v = 0.0
  let n = points.length() / 3
  for i in 0..<(n + 1) {
    let end = i == n
    let starts = end || points[3 * i] == 1.0
    if starts && i > 0 {
      if count < 3 || count > 12000 {
        return []
      }
      let area = (path + c * u - a * v).abs() * sx * sy / 2.0
      all += area
      if area > w * h * 0.045 || all > w * h * 0.28 {
        return []
      }
    }
    if end {
      break
    }
    let x = points[3 * i + 1]
    let y = points[3 * i + 2]
    if !(0.0 <= x && x <= width && 0.0 <= y && y <= height) {
      return []
    }
    if starts {
      paths += 1
      a = x
      u = y
      path = 0.0
      count = 0
    } else {
      if i == 0 || points[3 * i] != 0.0 {
        return []
      }
      path += c * y - x * v
    }
    c = x
    v = y
    count += 1
    let p = tx + sx * x
    let q = ty + sy * y
    if l > p {
      l = p
    }
    if r < p {
      r = p
    }
    if b > q {
      b = q
    }
    if t < q {
      t = q
    }
  }
  if all < 0.5 || paths > 1500 || r - l < 0.25 || t - b < 0.25 {
    return []
  }
  [l, b, r, t, all, paths.to_double()]
}
