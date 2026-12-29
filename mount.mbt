///|
/// Check a chain of PDF coordinate systems from the outside in the
/// array, traversed from the innermost outward. Units are PDF points.
/// Each record has a matrix and a clip box *before* that matrix. The
/// caller has to establish complete equivalence of the paint program
/// and its resources before using this calculation. Never estimate a
/// transform from the bounding box of the ink.
pub fn mounted_sheet(
  size : FixedArray[Double],
  chain : FixedArray[Double],
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> Array[Double] {
  let depth = chain.length() / 10
  if size.length() != 4 ||
    depth < 1 ||
    depth > 12 ||
    chain.length() != depth * 10 ||
    before.length() != after.length() ||
    before.length() < 8 * 40 ||
    before.length() > 8 * 50000 ||
    before.length() % 8 != 0 {
    return []
  }
  for v in size {
    if !(v >= 90.0 && v <= 4800.0) {
      return []
    }
  }
  let w = size[0]
  let h = size[1]
  let mut x = 0.0
  let mut y = 0.0
  let mut scale = 1.0
  let tol = 0.0005
  for j in 0..<depth {
    let k = (depth - 1 - j) * 10
    let z = chain[k]
    if !(z >= 0.02 &&
      z <= 50.0 &&
      chain[k + 1] == 0.0 &&
      chain[k + 2] == 0.0 &&
      z == chain[k + 3] &&
      chain[k + 4].abs() <= 12000.0 &&
      chain[k + 5].abs() <= 12000.0) {
      return []
    }
    // Changing only the final Box is not sufficient. A clip on an
    // intermediate form can conceal some of the original text.
    if !(chain[k + 6] >= -12000.0 &&
      chain[k + 7] >= -12000.0 &&
      chain[k + 8] <= 12000.0 &&
      chain[k + 9] <= 12000.0 &&
      x + tol >= chain[k + 6] &&
      y + tol >= chain[k + 7] &&
      x + scale * w <= chain[k + 8] + tol &&
      y + scale * h <= chain[k + 9] + tol) {
      return []
    }
    x = x * z + chain[k + 4]
    y = y * z + chain[k + 5]
    scale *= z
  }
  if !(scale >= 0.3 &&
    scale <= 2.5 &&
    x >= -tol &&
    y >= -tol &&
    x + scale * w <= size[2] + tol &&
    y + scale * h <= size[3] + tol &&
    (
      x >= 0.5 ||
      y >= 0.5 ||
      (1.0 - scale).abs() * w >= 0.5 ||
      (1.0 - scale).abs() * h >= 0.5 ||
      (size[2] - w).abs() >= 1.0 ||
      (size[3] - h).abs() >= 1.0
    )) {
    return []
  }
  let mut l = w
  let mut r = 0.0
  let mut bot = h
  let mut top = 0.0
  // Independently verify every glyph origin, advance and vertical
  // vector, with a small allowance for a reader's coordinate rounding.
  for i in 0..<(before.length() / 8) {
    let at = i * 8
    for j in 0..<6 {
      let off = if j >= 4 { 0.0 } else if j % 2 == 0 { x } else { y }
      let expected = scale * before[at + j] + off
      if !(before[at + j].abs() <= 12000.0 &&
        (after[at + j] - expected).abs() <= 0.015) {
        return []
      }
    }
    let px = before[at]
    let py = before[at + 1]
    if !(px >= -tol && py >= -tol && px <= w + tol && py <= h + tol) {
      return []
    }
    if px < l {
      l = px
    }
    if px > r {
      r = px
    }
    if py < bot {
      bot = py
    }
    if py > top {
      top = py
    }
  }
  if r - l < w * 0.15 || top - bot < h * 0.12 {
    return []
  }
  [scale, x, y]
}

///|
/// Rebuild an InkList or a rectangle in destination PDF coordinates.
/// Do not flatten, discard pen-up boundaries, clip or interpolate.
pub fn mounted_points(
  params : FixedArray[Double],
  path : FixedArray[Double],
) -> Array[Double] {
  if params.length() != 5 ||
    path.length() < 2 ||
    path.length() % 2 != 0 ||
    path.length() > 120000 {
    return []
  }
  if !(params[0] >= 0.3 &&
    params[0] <= 2.5 &&
    params[1].abs() < 12000.0 &&
    params[2].abs() < 12000.0 &&
    params[3] >= 90.0 &&
    params[4] >= 90.0 &&
    params[3] <= 4800.0 &&
    params[4] <= 4800.0) {
    return []
  }
  let out : Array[Double] = []
  for i in 0..<path.length() {
    let v = path[i] * params[0] + params[i % 2 + 1]
    if !(v >= 0.0 && v <= params[i % 2 + 3]) {
      return []
    }
    out.push(v)
  }
  out
}
