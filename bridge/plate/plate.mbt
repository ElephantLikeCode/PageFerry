///|
/// A clipped, nested reprint. A page outside these bounds stays with
/// the reader. The innermost Form must enclose *exactly* the old page.
/// The structural comparator verifies all streams and resources. This
/// module does not accept two pages on the basis of geometry alone.
fn frame(
  size : FixedArray[Double],
  chain : FixedArray[Double],
) -> Array[Double] {
  if size.length() != 4 ||
    chain.length() < 10 ||
    chain.length() % 10 != 0 ||
    chain.length() > 100 {
    return []
  }
  for x in size {
    if !(x >= 90.0 && x <= 4800.0) {
      return []
    }
  }
  let eps = 0.0005
  let mut left = 0.0
  let mut bottom = 0.0
  let mut scale = 1.0
  let steps = chain.length() / 10
  for j in 0..<steps {
    let k = (steps - 1 - j) * 10
    let w = size[0] * scale
    let h = size[1] * scale
    let r = chain[k]
    if !(r >= 0.05 &&
      r <= 20.0 &&
      chain[k + 1] == 0.0 &&
      chain[k + 2] == 0.0 &&
      chain[k + 3] == r &&
      chain[k + 4].abs() <= 12000.0 &&
      chain[k + 5].abs() <= 12000.0 &&
      chain[k + 6] >= -12000.0 &&
      chain[k + 7] >= -12000.0 &&
      chain[k + 8] <= 12000.0 &&
      chain[k + 9] <= 12000.0 &&
      chain[k + 6] <= left + eps &&
      chain[k + 7] <= bottom + eps &&
      chain[k + 8] + eps >= left + w &&
      chain[k + 9] + eps >= bottom + h) {
      return []
    }
    if j == 0 &&
      !(chain[k + 6] == 0.0 &&
      chain[k + 7] == 0.0 &&
      (chain[k + 8] - w).abs() <= eps &&
      (chain[k + 9] - h).abs() <= eps) {
      return []
    }
    left = r * left + chain[k + 4]
    bottom = r * bottom + chain[k + 5]
    scale *= r
  }
  if !(scale >= 0.5 &&
    scale <= 2.0 &&
    (scale - 1.0).abs() >= 0.002 &&
    left >= -eps &&
    bottom >= -eps &&
    left + size[0] * scale <= size[2] + eps &&
    bottom + size[1] * scale <= size[3] + eps) {
    return []
  }
  [scale, left, bottom]
}

///|
#export_name("frameOf")
pub fn frame_of(
  size : FixedArray[Double],
  chain : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(frame(size, chain)).stringify()
}

///|
/// Return UTF-16 positions in the new extraction for the unmodified
/// body of the original. Some readers return characters to the right
/// of a clipping rectangle only when it is a Form XObject, not when
/// that rectangle is the boundary of the page itself.
fn retained(
  size : FixedArray[Double],
  chain : FixedArray[Double],
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> Array[Int32] {
  let t = frame(size, chain)
  let n = before.length() / 8
  let m = after.length() / 8
  if t.length() != 3 ||
    n < 80 ||
    m <= n ||
    m > 50000 ||
    m - n > n / 4 ||
    before.length() != n * 8 ||
    after.length() != m * 8 {
    return []
  }
  let right = size[0] * t[0] + t[1]
  let slots = []
  let mut skipped = 0
  for k in 0..<m {
    let at = k * 8
    let x = after[at]
    let y = after[at + 1]
    let ex = after[at + 2]
    if !(x >= t[1] - 0.002 &&
      ex >= x &&
      ex <= size[2] + 80.0 &&
      y >= t[2] &&
      y <= t[2] + t[0] * size[1] &&
      (after[at + 3] - y).abs() < 0.001 &&
      after[at + 4] == 0.0 &&
      after[at + 5] > 0.0 &&
      after[at + 5] < 160.0) {
      return []
    }
    if x > right + 0.002 {
      if k == 0 ||
        skipped >= 100 ||
        (after[at - 7] - y).abs() > 0.002 ||
        (after[at - 6] - x).abs() > after[at + 5] ||
        after[at - 6] < right - after[at + 5] ||
        ex > right + 128.0 * t[0] {
        return []
      }
      skipped += 1
      continue
    }
    skipped = 0
    let i = slots.length()
    if i >= n {
      return []
    }
    for j in 0..<6 {
      let d = if j > 3 { 0.0 } else { t[1 + j % 2] }
      if !((before[i * 8 + j] * t[0] + d - after[at + j]).abs() <= 0.015) {
        return []
      }
    }
    slots.push(k)
  }
  if slots.length() == n {
    slots
  } else {
    []
  }
}

///|
#export_name("keptGlyphs")
pub fn kept_glyphs(
  size : FixedArray[Double],
  chain : FixedArray[Double],
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(retained(size, chain, before, after)).stringify()
}

///|
/// A thumbnail is only a veto. A weak page or a close alternative
/// elsewhere in the same document invalidates even a byte match.
#export_name("isolatedBackground")
pub fn isolated_background(a : FixedArray[Double], at : Int32) -> Bool {
  if at < 0 ||
    at >= a.length() / 1024 ||
    a.length() % 1024 != 0 ||
    a.length() > 1024 * 160 {
    return false
  }
  let pos = 1024 * at
  let mut sum = 0.0
  let mut sq = 0.0
  let mut occupied = 0
  for k in 0..<1024 {
    let g = a[pos + k]
    if !(g >= 0.0 && g <= 255.0) {
      return false
    }
    if g >= 5.0 {
      occupied += 1
    }
    sum += g
    sq += g * g
  }
  let variation = sq - sum * sum / 1024.0
  if occupied < 48 || variation < 8192.0 {
    return false
  }
  for i in 0..<(a.length() / 1024) {
    if i == at {
      continue
    }
    let mut err = 0.0
    for j in 0..<1024 {
      let w = a[1024 * i + j]
      if !(w >= 0.0 && w <= 255.0) {
        return false
      }
      let d = a[pos + j] - w
      err += d * d
    }
    if err < 1024.0 || err < variation * 0.035 {
      return false
    }
  }
  true
}
