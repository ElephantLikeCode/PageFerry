///|
/// Restore a reader's overhang on the final ligature of a two-line
/// highlight. Both pieces must have the same text and line division
/// (checked by the caller). The final two letters must occupy a single
/// cell in both books. The relative positions of all covered glyphs and
/// three neighbours at each end must agree under the same translation.
/// The function never guesses padding, chooses a candidate or changes
/// the matched text. An empty result requests the ordinary geometry.
pub fn wrapped_ligature(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  at : Int32,
  saved : FixedArray[Double],
  draw : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  if !(unit >= 0.1 && unit <= 10.0) ||
    old.length() % 8 != 0 ||
    fresh.length() % 8 != 0 ||
    old.length() / 8 > 60000 ||
    fresh.length() / 8 > 60000 ||
    first < 3 ||
    last <= first ||
    last > old.length() / 8 - 3 ||
    last - first < 6 ||
    last - first > 48 ||
    at < 3 ||
    at > fresh.length() / 8 - 3 - (last - first) ||
    saved.length() != 16 ||
    draw.length() != 16 {
    return []
  }
  let n = last - first
  if !equal_grid(old, last - 2, old, last - 1, 1) ||
    !equal_grid(fresh, at + n - 2, fresh, at + n - 1, 1) {
    return []
  }
  let dx = fresh[8 * at] - old[8 * first]
  let dy = fresh[8 * at + 1] - old[8 * first + 1]
  let em = old[8 * first + 5]
  if !(em * unit >= 4.0 &&
    em * unit <= 32.0 &&
    dx.abs() * unit <= 1440.0 &&
    dy.abs() * unit <= 1440.0) {
    return []
  }
  let mut stop = first
  let top = old[8 * first + 1]
  let bottom = old[8 * last - 7]
  if !(top - bottom >= 0.95 * em && top - bottom <= 1.9 * em) {
    return []
  }
  // Verify a single rigid move even if the new column is far away.
  // Include the unmarked letters on both sides, without assuming that
  // the first and last line of a paragraph have the same length.
  for i in (first - 3)..<(last + 3) {
    let a = 8 * i
    let b = 8 * (at + i - first)
    for j in 0..<8 {
      let offset = if j == 0 || j == 2 {
        dx
      } else if j == 1 || j == 3 {
        dy
      } else {
        0.0
      }
      let eps = if j < 6 { 0.04 / unit } else { 0.003 }
      if !((old[a + j] + offset - fresh[b + j]).abs() <= eps) {
        return []
      }
    }
    if i < first || i >= last {
      continue
    }
    if !((old[a + 5] - em).abs() * unit <= 0.04 &&
      old[a + 2] > old[a] &&
      fresh[b + 2] > fresh[b] &&
      old[a + 4].abs() <= 0.001 &&
      fresh[b + 4].abs() <= 0.001 &&
      (old[a + 3] - old[a + 1]).abs() * unit <= 0.01 &&
      (fresh[b + 3] - fresh[b + 1]).abs() * unit <= 0.01) {
      return []
    }
    if (old[a + 1] - top).abs() * unit <= 0.04 {
      if i != stop {
        return []
      }
      stop = i + 1
    } else if !((old[a + 1] - bottom).abs() * unit <= 0.04) {
      return []
    }
  }
  if stop - first < 2 ||
    last - stop < 2 ||
    equal_grid(old, last - 1, old, last, 1) {
    return []
  }
  let result = FixedArray::makei(16, i => {
    saved[i] + (if i % 2 == 0 { dx } else { dy })
  })
  for b in 0..<2 {
    let j = b * 8
    if !horizontal(saved, j) || !horizontal(draw, j) || !horizontal(result, j) {
      return []
    }
    let h = saved[j + 1] - saved[j + 5]
    let right = result[j + 2] - draw[j + 2]
    let a = if b == 0 { first } else { stop }
    let z = if b == 0 { stop } else { last }
    if !(h >= 0.75 * em &&
      h <= 1.3 * em &&
      (saved[j] - old[a * 8]).abs() * unit <= 0.05 &&
      (draw[j + 2] - fresh[8 * (at + z - first) - 6]).abs() * unit <= 0.05 &&
      (result[j] - draw[j]).abs() * unit <= 0.05 &&
      (result[j + 1] - draw[j + 1]).abs() <= 0.16 * em &&
      (result[j + 5] - draw[j + 5]).abs() <= 0.16 * em) {
      return []
    }
    if b == 0 {
      if right.abs() * unit > 0.05 {
        return []
      }
    } else if !(right >= 0.10 * em && right <= 0.40 * em) {
      return []
    }
  }
  let group = FixedArray::make(n, -1)
  if !contains_only(old, first, n, saved, 0.05 / unit, group) ||
    !contains_only(fresh, at, n, result, 0.05 / unit, group) {
    return []
  }
  for i in 0..<n {
    if group[i] != (if first + i < stop { 0 } else { 1 }) {
      return []
    }
  }
  result
}
