///|
/// Fit a translation in PDF points using character baselines from
/// independent text runs. Each 4-tuple contains an old and new origin.
/// Never infer scale, rotation or line wrapping. These are candidates for
/// visual inspection only. Return dx, dy and the count of close anchors.
pub fn layer_translation(
  points : FixedArray[Double],
  width : Double,
  height : Double,
) -> Array[Double] {
  let n = points.length() / 4
  if n * 4 != points.length() ||
    n < 80 ||
    n > 30000 ||
    !(width >= 90.0 && width <= 2500.0 && height >= 90.0 && height <= 2500.0) {
    return []
  }
  let xs : Array[Double] = []
  let ys : Array[Double] = []
  for i in 0..<n {
    let at = i * 4
    for j in 0..<4 {
      let x = points[at + j]
      if !(x >= -5.0 && x <= 2505.0) {
        return []
      }
    }
    xs.push(points[at + 2] - points[at])
    ys.push(points[at + 3] - points[at + 1])
  }
  xs.sort_by((a, b) => a.compare(b))
  ys.sort_by((a, b) => a.compare(b))
  let dx = xs[n / 2]
  let dy = ys[n / 2]
  if dx.abs() > 1.5 || dy.abs() > 1.5 {
    return []
  }
  let mut near = 0
  let mut far = 0
  let mut l = width
  let mut r = 0.0
  let mut top = height
  let mut bottom = 0.0
  for i in 0..<n {
    let p = i * 4
    let x = points[p]
    let y = points[p + 1]
    let u = (points[p + 2] - x - dx).abs()
    let v = (points[p + 3] - y - dy).abs()
    if u > 2.5 || v > 2.5 {
      far += 1
    }
    if u <= 0.68 && v <= 0.68 {
      near += 1
      if x < l {
        l = x
      }
      if x > r {
        r = x
      }
      if y < top {
        top = y
      }
      if y > bottom {
        bottom = y
      }
    }
  }
  if near * 100 < n * 96 ||
    far * 1000 > n * 8 ||
    r - l < width * 0.24 ||
    bottom - top < height * 0.2 {
    return []
  }
  [dx, dy, near.to_double()]
}

///|
/// Compare two paired render changes. Both inputs are taken from the
/// same output viewport. These checks cannot create a mask. Only a
/// validated drawing stream can contribute to the new document.
/// Return the background error, the visible area of the old marks,
/// their overlap in both render pairs, and the ratio of changed energy.
pub fn layer_evidence(
  marked : FixedArray[Byte],
  stripped : FixedArray[Byte],
  clean : FixedArray[Byte],
  preview : FixedArray[Byte],
) -> Array[Double] {
  let n = marked.length()
  if n < 4096 ||
    n % 4 != 0 ||
    n > 4 * 2048 * 2048 ||
    stripped.length() != n ||
    clean.length() != n ||
    preview.length() != n {
    return []
  }
  let mut background = 0.0
  let mut changed = 0
  let mut placed = 0
  let mut shared = 0
  let mut first = 0.0
  let mut second = 0.0
  let mut overlap = 0.0
  for i in 0..<(n / 4) {
    let mut left = 0
    let mut right = 0
    for c in 0..<3 {
      let j = 4 * i + c
      let a = marked[j].to_int() - stripped[j].to_int()
      let b = preview[j].to_int() - clean[j].to_int()
      background += (clean[j].to_int() - stripped[j].to_int()).abs().to_double()
      left += a.abs()
      right += b.abs()
      if a * b > 0 {
        let smaller = if a.abs() < b.abs() { a.abs() } else { b.abs() }
        overlap += smaller.to_double()
      }
    }
    if left > 32 {
      changed += 1
    }
    if right > 32 {
      placed += 1
    }
    if left > 32 && right > 32 {
      shared += 1
    }
    first += left.to_double()
    second += right.to_double()
  }
  if changed < 12 || placed < 12 || first < 1200.0 || second < 1200.0 {
    return []
  }
  let pixels = (n / 4).to_double()
  let mae = background / (pixels * 3.0)
  let cover = changed.to_double() / pixels
  let consistency = overlap * 2.0 / (first + second)
  let support = 2.0 * shared.to_double() / (changed + placed).to_double()
  [mae, cover, consistency, support, second / first]
}
