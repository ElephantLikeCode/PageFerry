///|
/// Reject ambiguous image candidates before an independent full-pixel
/// reconstruction. A thumbnail can *only* nominate or veto a pair. Its
/// distance is never evidence of equality. Each row has a 32 x 32 grid
/// of mean paper darkness (a negative first value denotes a blank row).
/// A second nearby sheet in either book blocks automatic assignment.
pub fn isolated_scans(
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> Array[Int32] {
  let d = 1024
  let n = before.length() / d
  let m = after.length() / d
  if n <= 0 ||
    m <= 0 ||
    n + m > 256 ||
    n * d != before.length() ||
    m * d != after.length() {
    return []
  }
  let all : Array[FixedArray[Double]] = [before, after]
  let scores : Array[Double] = []
  for book in all {
    for page in 0..<(book.length() / d) {
      if book[page * d] < 0.0 {
        scores.push(0.0)
        continue
      }
      let mut total = 0.0
      for at in (page * d)..<((page + 1) * d) {
        let sample = book[at]
        if !(sample >= 0.0 && sample <= 255.0) {
          return []
        }
        total += sample
      }
      scores.push(total)
    }
  }
  let near : Array[Int32] = Array::make(n + m, 0)
  let choice : Array[Int32] = Array::make(n, -1)
  // A candidate must be close in both absolute and relative error.
  // Use a broader bound to reject potential duplicates. The latter
  // includes images with a small change, stamps and re-encodings.
  for i in 0..<(n + m) {
    if scores[i] < 1024.0 {
      continue
    }
    let l = if i < n { before } else { after }
    let ix = if i < n { i * d } else { (i - n) * d }
    for j in (i + 1)..<(n + m) {
      if scores[j] < 1024.0 {
        continue
      }
      let r = if j < n { before } else { after }
      let iy = if j < n { j * d } else { (j - n) * d }
      let limit = (0.028 * (scores[i] + scores[j])).max(2200.0).min(4000.0)
      if (scores[i] - scores[j]).abs() > limit {
        continue
      }
      let mut difference = 0.0
      for k in 0..<d {
        difference += (l[ix + k] - r[iy + k]).abs()
        if difference > limit {
          break
        }
      }
      if difference <= limit {
        near[i] += 1
        near[j] += 1
        if i < n && j >= n && difference <= limit * 0.55 {
          choice[i] = j - n
        }
      }
    }
  }
  for i, target in choice {
    if target < 0 || near[i] != 1 || near[n + target] != 1 {
      choice[i] = -1
    }
  }
  choice
}
