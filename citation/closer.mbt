///|
/// Decide ownership of a detached closing mark when two very deep
/// highlights overlap. Text extraction can put the mark's *centre*
/// inside the upper stripe although it shares a baseline with the
/// full stop below. The second stripe has to end at the full stop.
/// Do not turn this into a general punctuation trimming rule.
pub fn detached_closer(
  left : FixedArray[Double],
  right : FixedArray[Double],
  start : Int32,
  second : Int32,
  end : Int32,
  peer : Int32,
  saved : FixedArray[Double],
  unit : Double,
  suffix : String,
) -> Bool {
  if !(suffix is (".■" | ".□" | ".∎" | "。■" | "。□" | "。∎")) ||
    saved.length() != 16 ||
    !unit.is_finite() ||
    unit <= 0.0 ||
    left.length() % 8 != 0 ||
    right.length() % 8 != 0 ||
    start < 0 ||
    peer < 0 ||
    end < start ||
    end > left.length() / 8 ||
    second < start ||
    second >= end ||
    second - start < 3 ||
    end - second < 4 ||
    end - start > 440 ||
    peer > right.length() / 8 - (end - start) {
    return false
  }
  for v in saved {
    if !v.is_finite() || v.abs() >= 1000000.0 {
      return false
    }
  }
  let near = fn(a : Double, b : Double) { (a - b).abs() * unit <= 0.06 }
  for i in [0, 8] {
    if !near(saved[i], saved[i + 4]) ||
      !near(saved[i + 1], saved[i + 3]) ||
      !near(saved[i + 2], saved[i + 6]) ||
      !near(saved[i + 5], saved[i + 7]) ||
      saved[i] >= saved[i + 2] ||
      saved[i + 1] <= saved[i + 5] {
      return false
    }
  }
  let hi = start * 8
  let low = second * 8
  let last = (end - 2) * 8
  let mark = last + 8
  let size = left[mark + 5]
  let y = left[low + 1]
  let step = left[hi + 1] - y
  if !(size * unit >= 5.0 &&
    size * unit <= 32.0 &&
    step >= 0.9 * size &&
    step <= 1.9 * size) ||
    !near(left[mark + 1], y) ||
    !near(left[last + 1], y) ||
    !near(left[mark + 5], left[last + 5]) ||
    !near(left[hi], saved[0]) ||
    !near(left[low - 6], saved[2]) ||
    !near(left[low], saved[8]) ||
    !near(left[last + 2], saved[10]) {
    return false
  }
  // The old first stripe really runs past the mark in x, but not
  // down to its baseline. The second stripe ends far to its left.
  if saved[1] <= left[hi + 1] ||
    saved[5] >= left[hi + 1] ||
    saved[5] <= y ||
    saved[5] > y + size * 0.65 ||
    saved[9] <= y ||
    saved[13] >= y ||
    saved[9] < saved[5] ||
    left[mark] - saved[10] < 3.0 * size ||
    left[mark + 2] > saved[2] + 0.06 / unit ||
    left[mark + 2] - left[mark] < 0.3 * size ||
    left[mark + 2] - left[mark] > 1.5 * size {
    return false
  }
  // Compare the actual layout before and after. Equal characters
  // alone cannot prove whether a detached mark is at the margin.
  for n in 0..<(end - start) {
    let i = hi + n * 8
    let j = peer * 8 + n * 8
    for axis in 0..<6 {
      if !near(left[i + axis], right[j + axis]) {
        return false
      }
    }
    if !near(left[i + 1], left[i + 3]) ||
      !(left[i + 2] > left[i] && left[i + 5] > 0.0) ||
      (left[i + 1] - (if i < low { left[hi + 1] } else { y })).abs() >
      size * 0.6 {
      return false
    }
  }
  true
}
