///|
/// Check every covered and uncovered cell on a sheet. An unselected
/// center close to an edge or neighboring text entering the box makes
/// the projection unsafe. Preserve the order of multiline rectangles.
fn contains_only(
  grid : FixedArray[Double],
  start : Int32,
  count : Int32,
  quad : FixedArray[Double],
  slack : Double,
  membership : FixedArray[Int32],
) -> Bool {
  let mut active = -1
  let lines = quad.length() / 8
  for i in 0..<(grid.length() / 8) {
    let k = i * 8
    for j in k..<(k + 8) {
      if !grid[j].is_finite() || grid[j].abs() > 1000000.0 {
        return false
      }
    }
    let (cx, cy) = center(grid, k)
    let mark = i >= start && i < start + count
    let half = (grid[k + 6] - grid[k + 7]).abs() * 0.5
    let rx = (grid[k + 2] - grid[k]).abs() * 0.5 + grid[k + 4].abs() * half
    let ry = (grid[k + 3] - grid[k + 1]).abs() * 0.5 + grid[k + 5].abs() * half
    let mut chosen = -1
    for b in 0..<lines {
      let j = b * 8
      let state = zone(quad, j, cx, cy, slack)
      if state < 0 {
        return false
      }
      if state == 1 {
        if !mark || chosen != -1 {
          return false
        }
        chosen = b
      } else if !mark {
        // Do not pull any new character into a translated edge, even
        // if its baseline center would still be outside the highlight.
        if cx + rx > quad[j] + slack &&
          cx - rx < quad[j + 2] - slack &&
          cy + ry > quad[j + 5] + slack &&
          cy - ry < quad[j + 1] - slack {
          return false
        }
      }
    }
    if mark {
      if chosen < 0 || chosen < active || chosen > active + 1 {
        return false
      }
      let earlier = membership[i - start]
      if earlier != -1 && earlier != chosen {
        return false
      }
      membership[i - start] = chosen
      active = chosen
    }
  }
  active == lines - 1
}

///|
/// Require a demonstrated loss of a painted edge. Two supported cases
/// are an old line with a short overhang and a single box around text
/// that the new typesetter splits into several different baselines.
fn clipped_edge(
  q : FixedArray[Double],
  draw : FixedArray[Double],
  scale : Double,
  mixed : Bool,
) -> Bool {
  if draw.length() == 0 || draw.length() % 8 != 0 || draw.length() > 128 {
    return false
  }
  for i in 0..<(draw.length() / 8) {
    if !horizontal(draw, i * 8) {
      return false
    }
  }
  if q.length() == 8 && draw.length() > 8 && mixed {
    let h = q[1] - q[5]
    let mut hi = draw[1]
    let mut lo = draw[5]
    let mut right = draw[0]
    if (q[0] - draw[0]).abs() * scale > 0.05 {
      return false
    }
    for i in 0..<(draw.length() / 8) {
      let j = i * 8
      if draw[j] < right - 0.05 / scale {
        return false
      }
      right = draw[j + 2]
      if draw[j + 1] > hi {
        hi = draw[j + 1]
      }
      if draw[j + 5] < lo {
        lo = draw[j + 5]
      }
    }
    return (right - q[2]).abs() * scale <= 0.05 &&
      (hi - q[1]) * scale <= 0.08 &&
      (q[5] - lo) * scale <= 0.08 &&
      h >= 1.2 * (hi - lo) &&
      h <= 1.9 * (hi - lo)
  }
  if draw.length() != q.length() {
    return false
  }
  let mut lost = false
  for b in 0..<(q.length() / 8) {
    let j = b * 8
    let h = q[j + 1] - q[j + 5]
    let l = draw[j] - q[j]
    let r = q[j + 2] - draw[j + 2]
    if l * scale < -0.04 ||
      r * scale < -0.04 ||
      l > 0.32 * h ||
      r > 0.32 * h ||
      (q[j + 1] - draw[j + 1]).abs() * scale > 0.06 ||
      (q[j + 5] - draw[j + 5]).abs() * scale > 0.06 {
      return false
    }
    if l > 0.12 * h || r > 0.12 * h {
      lost = true
    }
  }
  lost
}

///|
/// Try translating an existing, already matched highlighter. No text
/// matching or status decisions happen here. Use only on identical
/// printed selections of upright text checked by the PDF adapter.
/// Return no points if the layout, geometry or coverage is ambiguous.
pub fn translated_highlight(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  start : Int32,
  saved : FixedArray[Double],
  rebuilt : FixedArray[Double],
  scale : Double,
) -> FixedArray[Double] {
  let boxes = saved.length() / 8
  if !scale.is_finite() ||
    scale < 0.1 ||
    scale > 10.0 ||
    saved.length() % 8 != 0 ||
    boxes <= 0 ||
    boxes > 8 ||
    old.length() % 8 != 0 ||
    fresh.length() % 8 != 0 ||
    old.length() / 8 > 120000 / boxes ||
    fresh.length() / 8 > 120000 / boxes ||
    first < 0 ||
    last <= first ||
    last > old.length() / 8 ||
    start < 0 ||
    start > fresh.length() / 8 ||
    last - first > fresh.length() / 8 - start ||
    last - first < 4 ||
    last - first > 512 {
    return []
  }
  let n = last - first
  let u = first * 8
  let v = start * 8
  let dx = fresh[v] - old[u]
  let dy = fresh[v + 1] - old[u + 1]
  if !(dx.abs() * scale <= 36.0 && dy.abs() * scale <= 36.0) {
    return []
  }
  let mut levels = false
  let mut metric = false
  for i in 0..<n {
    let a = u + i * 8
    let b = v + i * 8
    if !(old[a + 5] * scale >= 3.5 &&
      old[a + 5] * scale <= 32.0 &&
      old[a + 2] > old[a] &&
      fresh[b + 2] > fresh[b] &&
      old[a + 4].abs() < 0.001 &&
      fresh[b + 4].abs() < 0.001 &&
      (old[a + 5] - fresh[b + 5]).abs() * scale <= 0.02 &&
      (old[a + 1] - old[a + 3]).abs() * scale <= 0.01 &&
      (fresh[b + 1] - fresh[b + 3]).abs() * scale <= 0.01) {
      return []
    }
    for d in 0..<4 {
      let offset = if d % 2 == 0 { dx } else { dy }
      if (fresh[b + d] - old[a + d] - offset).abs() * scale > 0.035 {
        return []
      }
    }
    if (old[a + 1] - old[u + 1]).abs() > 0.20 * old[u + 5] {
      levels = true
    }
    if (old[a + 6] - fresh[b + 6]).abs() > 0.12 ||
      (old[a + 7] - fresh[b + 7]).abs() > 0.12 {
      metric = true
    }
  }
  let result = FixedArray::make(saved.length(), 0.0)
  for i in 0..<saved.length() {
    result[i] = saved[i] + (if i % 2 == 0 { dx } else { dy })
  }
  for b in 0..<boxes {
    let k = b * 8
    let h = (saved[k + 1] - saved[k + 5]) * scale
    if !horizontal(saved, k) || !horizontal(result, k) || h < 3.0 || h > 48.0 {
      return []
    }
  }
  let membership = FixedArray::make(n, -1)
  if !clipped_edge(result, rebuilt, scale, levels && metric) ||
    !contains_only(old, first, n, saved, 0.05 / scale, membership) ||
    !contains_only(fresh, start, n, result, 0.05 / scale, membership) {
    return []
  }
  result
}
