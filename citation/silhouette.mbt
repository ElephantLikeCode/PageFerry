///|
/// A narrow unannotated strip around a candidate symbol, sampled at
/// 64 pixels per em. The y origin is on row 32. The visible pixels
/// belong to one row run. A neighbouring row outside the guard is not
/// part of the symbol, even when it came from the same font.
priv struct Silhouette {
  first : Int32
  last : Int32
  count : Int32
  margin : Int32
}

///|
fn silhouette(mask : FixedArray[Int32], gap : Bool) -> Silhouette? {
  if mask.length() != 10240 {
    return None
  }
  let rows = FixedArray::make(160, 0)
  for i in 0..<10240 {
    if mask[i] != 0 && mask[i] != 1 {
      return None
    }
    rows[i / 64] += mask[i]
  }
  if rows[34] == 0 {
    return None
  }
  let mut first = 34
  let mut last = first
  while first > 0 && rows[first - 1] != 0 {
    first -= 1
  }
  while last < 159 && rows[last + 1] != 0 {
    last += 1
  }
  if first < 8 || last > 151 {
    return None
  }
  for j in 1..<8 {
    if rows[first - j] != 0 || rows[last + j] != 0 {
      return None
    }
  }
  let n = last - first + 1
  if gap {
    // An isolated, baseline-adjacent mark that the text extractor
    // did not index. Only a compact ring with an interior dot is used.
    if first > 24 || last < 40 || last > 59 || n < 24 || n > 48 {
      return None
    }
  } else if first < 26 || first > 35 || n < 55 || n > 125 {
    return None
  }
  let mut margin = 31
  let mut count = 0
  let mut islands = 0
  for y in first..<(last + 1) {
    count += rows[y]
    let mut bands = 0
    for x in 0..<64 {
      let i = 64 * y + x
      if mask[i] == 1 {
        if x < margin {
          margin = x
        }
        if 63 - x < margin {
          margin = 63 - x
        }
        if x == 0 || mask[i - 1] == 0 {
          bands += 1
        }
      }
    }
    if gap && bands == 3 && (y * 2 - first - last).abs() < n / 3 {
      islands += 1
    }
  }
  // A detector for unindexed ink must not accept a dash, dust or
  // ordinary punctuation. Keep tighter bounds than for indexed glyphs.
  if count < n * 3 ||
    count > n * 34 ||
    (gap && (islands < 3 || margin < 2 || margin > 14)) {
    return None
  }
  Some({ first, last, count, margin, })
}

///|
/// Use the actual ink rather than a single estimated text center to
/// determine whether the old mark included this symbol. Agreement must
/// hold independently on both rendered pages. No external examples,
/// font name dictionary, or optical character recognition is required.
fn confirm_shape(
  first : FixedArray[Int32],
  second : FixedArray[Int32],
  saved : FixedArray[Double],
  left : Double,
  right : Double,
  origin : Double,
  em : Double,
  mode : Int32,
) -> Silhouette? {
  guard silhouette(first, mode == 4) is Some(a) else { return None }
  guard silhouette(second, mode == 4) is Some(b) else { return None }
  if (a.first - b.first).abs() > 1 ||
    (a.last - b.last).abs() > 1 ||
    (mode != 3 && (a.margin < 1 || b.margin < 1)) {
    return None
  }
  let mut covered = 0
  let mut shared = 0
  for y in a.first..<(a.last + 1) {
    let cy = origin + (31.5 - y.to_double()) * em / 64.0
    for x in 0..<64 {
      let i = y * 64 + x
      if first[i] == 0 {
        continue
      }
      if second[i] == 1 {
        shared += 1
      }
      let cx = left + (x.to_double() + 0.5) * (right - left) / 64.0
      for r in 0..<(saved.length() / 8) {
        let j = r * 8
        if cx > saved[j] &&
          cx < saved[j + 2] &&
          cy > saved[j + 5] &&
          cy < saved[j + 1] {
          covered += 1
          break
        }
      }
    }
  }
  let diff = a.count + b.count - 2 * shared
  if diff < 0 || 20 * diff > a.count + b.count {
    return None
  }
  if mode == 3 {
    if 16 * covered > a.count {
      return None
    }
  } else if mode == 4 {
    if covered != a.count || diff * 50 > a.count + b.count {
      return None
    }
  } else if 5 * covered < 4 * a.count {
    return None
  }
  Some(b)
}

///|
fn strip_frame(
  g : FixedArray[Double],
  i : Int32,
  u : Double,
  gap : Bool,
) -> Bool {
  if g.length() > 960000 ||
    g.length() % 8 != 0 ||
    i < 1 ||
    i >= g.length() / 8 - 1 {
    return false
  }
  let k = i * 8
  let size = g[k + 5]
  let w = g[k + 2] - g[k]
  let rise = g[k + 1] - g[k - 7]
  let dx = g[k] - g[k - 6]
  size * u >= 4.0 &&
  size * u <= 32.0 &&
  w >= 0.30 * size &&
  w <= 1.7 * size &&
  dx >= -0.05 / u &&
  dx < 1.1 * size &&
  (gap || (rise >= 0.40 * size && rise < 1.25 * size)) &&
  g[k + 4].abs() < 0.001 &&
  g[k - 4].abs() < 0.001 &&
  (g[k + 3] - g[k + 1]).abs() < 0.001 &&
  (g[k - 5] - g[k - 7]).abs() < 0.001 &&
  g[k + 6] >= 0.55 &&
  g[k + 6] <= 0.95 &&
  g[k + 7] >= -0.40 &&
  g[k + 7] <= -0.10
}

///|
/// Does the projected cell meet any other text in this column? A
/// neighbouring cell overlapping by a single digit is a hard veto.
fn clear_strip(
  g : FixedArray[Double],
  i : Int32,
  q : FixedArray[Double],
  slack : Double,
) -> Bool {
  if !horizontal(q, 0) {
    return false
  }
  for index in 0..<(g.length() / 8) {
    let k = index * 8
    for j in k..<(k + 8) {
      if !g[j].is_finite() || g[j].abs() > 1000000.0 {
        return false
      }
    }
    if index == i {
      continue
    }
    let (cx, cy) = center(g, k)
    let half = (g[k + 6] - g[k + 7]).abs() * 0.5
    let rx = (g[k + 2] - g[k]).abs() * 0.5 + g[k + 4].abs() * half
    let ry = (g[k + 3] - g[k + 1]).abs() * 0.5 + g[k + 5].abs() * half
    if zone(q, 0, cx, cy, slack) != 0 ||
      (
        cx + rx > q[0] + slack &&
        cx - rx < q[2] - slack &&
        cy + ry > q[5] + slack &&
        cy - ry < q[1] - slack
      ) {
      return false
    }
  }
  true
}

///|
/// 1. A missed final operator. 2. A single internal operator.
/// 3. A radical caught by the line above. 4. A printed, unindexed
/// subscript. A positive result for case 3 is still only evidence for
/// trimming that final cell. The adapter must re-read the new range.
pub fn measured_strip(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  index : Int32,
  at : Int32,
  saved : FixedArray[Double],
  unit : Double,
  first : FixedArray[Int32],
  second : FixedArray[Int32],
  mode : Int32,
) -> FixedArray[Double] {
  let gap = mode == 4
  if mode < 1 ||
    mode > 4 ||
    !unit.is_finite() ||
    unit < 0.1 ||
    unit > 10.0 ||
    saved.length() == 0 ||
    saved.length() > 48 ||
    saved.length() % 8 != 0 ||
    !strip_frame(old, index, unit, gap) ||
    !strip_frame(fresh, at, unit, gap) {
    return []
  }
  for j in 0..<(saved.length() / 8) {
    if !horizontal(saved, 8 * j) {
      return []
    }
  }
  let i = index * 8
  let k = at * 8
  let em = old[i + 5]
  let size = fresh[k + 5]
  let last = saved.length() - 8
  let w = old[i + 2] - old[i]
  let width = fresh[k + 2] - fresh[k]
  if !((em - size).abs() <= 0.035 * em &&
    (w / em - width / size).abs() < 0.02 &&
    ((old[i + 1] - old[i - 7]) / em - (fresh[k + 1] - fresh[k - 7]) / size).abs() <
    0.045) {
    return []
  }
  let mut x = old[i]
  let mut edge = old[i + 2]
  let mut y = fresh[k]
  let mut right = fresh[k + 2]
  if gap {
    let span = (saved[last + 2] - edge) / em
    if !(span >= 0.4 &&
      span <= 0.88 &&
      saved[last] < old[i] &&
      saved[last + 1] > old[i + 1] &&
      saved[last + 5] < old[i + 1] &&
      saved[last + 5] > old[i + 1] - em &&
      (old[i + 5] - fresh[k + 5]).abs() <= 0.02 / unit) {
      return []
    }
    x = edge
    edge = saved[last + 2]
    y = right
    right += span * size
  } else if mode == 3 {
    if last == 0 ||
      (saved[last + 2] - old[i - 6]).abs() * unit > 0.045 ||
      saved[last] >= old[i - 8] ||
      old[i] - old[i - 6] < 0.20 * em ||
      fresh[k] - fresh[k - 6] < 0.20 * size ||
      saved[last + 1] < old[i - 7] ||
      saved[last + 5] > old[i - 7] {
      return []
    }
  } else if mode == 1 {
    if (saved[last + 2] - edge).abs() * unit > 0.04 ||
      saved[last] >= old[i - 8] ||
      saved[last + 1] < old[i + 1] - 0.05 * em ||
      saved[last + 5] > old[i + 1] - 0.8 * em {
      return []
    }
  }
  guard confirm_shape(first, second, saved, x, edge, old[i + 1], em, mode)
    is Some(s) else {
    return []
  }
  let high = (34.0 - s.first.to_double()) / 64.0
  let low = (s.last.to_double() - 29.0) / 64.0
  for pass in 0..<4 {
    let inside = pass % 2 == 1
    if inside && s.margin < 2 {
      continue
    }
    let mut out : FixedArray[Double] = []
    let mut ok = true
    for side in 0..<2 {
      let g = if side == 0 { old } else { fresh }
      let l = if side == 0 { i } else { k }
      let base = g[l + 1]
      let h = g[l + 5]
      let lo = if side == 0 { x } else { y }
      let hi = if side == 0 { edge } else { right }
      let dx = if inside { (hi - lo) / 64.0 } else { 0.0 }
      let rise = (g[l + 6] + g[l + 7]) * 0.5 + 0.08
      let top = base +
        (if !gap && pass < 2 && rise > high { rise } else { high }) * h
      let bottom = base - low * h
      out = [lo + dx, top, hi - dx, top, lo + dx, bottom, hi - dx, bottom]
      if !clear_strip(g, if gap { -1 } else { l / 8 }, out, 0.05 / unit) {
        ok = false
        break
      }
    }
    if ok {
      return out
    }
  }
  []
}
