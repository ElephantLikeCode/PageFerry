///|
/// Some figure exporters store a one-unit nominal height even though
/// the visible lettering is several times taller. Recover the user's
/// painted height only when an entire run undergoes one uniform scale.
/// Matching text and verifying the projected selection are caller duties.
pub fn scaled_label(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  start : Int32,
  saved : FixedArray[Double],
  rebuilt : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  if !unit.is_finite() ||
    unit < 0.1 ||
    unit > 10.0 ||
    saved.length() != 8 ||
    rebuilt.length() != 8 ||
    !horizontal(saved, 0) ||
    !horizontal(rebuilt, 0) ||
    old.length() % 8 != 0 ||
    fresh.length() % 8 != 0 ||
    old.length() > 960000 ||
    fresh.length() > 960000 ||
    first < 0 ||
    last <= first ||
    last > old.length() / 8 ||
    start < 0 ||
    start > fresh.length() / 8 ||
    last - first > fresh.length() / 8 - start ||
    last - first < 4 ||
    last - first > 80 {
    return []
  }
  let n = last - first
  let a = first * 8
  let b = start * 8
  let last_old = (last - 1) * 8
  let last_new = (start + n - 1) * 8
  let w = old[last_old + 2] - old[a]
  let z = fresh[last_new + 2] - fresh[b]
  let h = saved[1] - saved[5]
  let tiny = rebuilt[1] - rebuilt[5]
  if !(w * unit > 4.0 &&
    z * unit > 4.0 &&
    h * unit >= 5.0 &&
    h * unit <= 40.0 &&
    tiny * unit >= 0.2 &&
    tiny * unit <= 3.0 &&
    (saved[0] - old[a]).abs() * unit <= 0.08 &&
    (saved[2] - old[last_old + 2]).abs() * unit <= 0.08 &&
    (rebuilt[0] - fresh[b]).abs() * unit <= 0.08 &&
    (rebuilt[2] - fresh[last_new + 2]).abs() * unit <= 0.08 &&
    saved[1] - old[a + 1] >= h * 0.50 &&
    saved[1] - old[a + 1] <= h * 0.95 &&
    (old[a] - fresh[b]).abs() * unit <= 36.0 &&
    (old[a + 1] - fresh[b + 1]).abs() * unit <= 36.0) {
    return []
  }
  let ratio = z / w
  if ratio < 0.75 ||
    ratio > 1.34 ||
    h * ratio < tiny * 4.0 ||
    h * ratio > tiny * 22.0 ||
    h * ratio * unit > 40.0 {
    return []
  }
  for i in 0..<n {
    let k = a + i * 8
    let t = b + i * 8
    let em = old[k + 5]
    let size = fresh[t + 5]
    let dx = old[k + 2] - old[k]
    let dy = fresh[t + 2] - fresh[t]
    if !(em * unit >= 0.2 &&
      em * unit <= 3.0 &&
      size * unit >= 0.2 &&
      size * unit <= 3.0 &&
      dx > em * 1.5 &&
      dx < em * 15.0 &&
      dy > size * 1.5 &&
      dy < size * 15.0 &&
      (em - old[a + 5]).abs() * unit <= 0.01 &&
      (size - em * ratio).abs() * unit <= 0.01 &&
      (tiny - size).abs() * unit <= 0.1 &&
      old[k + 4].abs() <= 0.001 &&
      fresh[t + 4].abs() <= 0.001 &&
      (old[k + 6] - fresh[t + 6]).abs() < 0.02 &&
      (old[k + 7] - fresh[t + 7]).abs() < 0.02) {
      return []
    }
    if i > 0 &&
      (
        !(old[k] > old[k - 8] && fresh[t] > fresh[t - 8]) ||
        old[k] < old[k - 6] - 0.1 / unit ||
        old[k] > old[k - 6] + h * 0.5
      ) {
      return []
    }
    for end in 0..<2 {
      let u = k + 2 * end
      let v = t + 2 * end
      if (old[u + 1] - old[a + 1]).abs() * unit > 0.03 ||
        (fresh[v + 1] - fresh[b + 1]).abs() * unit > 0.03 ||
        (fresh[v] - fresh[b] - (old[u] - old[a]) * ratio).abs() * unit > 0.03 {
        return []
      }
    }
  }
  let result = FixedArray::make(8, 0.0)
  for i in 0..<8 {
    let d = i % 2
    result[i] = fresh[b + d] + (saved[i] - old[a + d]) * ratio
  }
  let membership = FixedArray::make(n, -1)
  if !horizontal(result, 0) ||
    !contains_only(old, first, n, saved, 0.05 / unit, membership) ||
    !contains_only(fresh, start, n, result, 0.05 / unit, membership) {
    return []
  }
  result
}
