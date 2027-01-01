///|
/// Some CJK fonts place the opening parenthesis or closing quote half an
/// em back over the full stop. The saved right edge is then BOTH the exact
/// end of the full stop and the centre of its neighbour. Resolve only a
/// reproducible tie on a normal horizontal baseline, in both editions.
/// Interior punctuation and intentionally included quotation marks stay put.
#export_name("coincidentEdge")
pub fn coincident_edge(
  prior : FixedArray[Double],
  later : FixedArray[Double],
  saved : FixedArray[Double],
  end_a : Int32,
  end_b : Int32,
  suffix : String,
) -> Bool {
  if !(suffix is ("。”" | "。’" | "。（" | "。」" | "。』")) ||
    saved.length() < 8 ||
    saved.length() > 64 ||
    saved.length() % 8 != 0 {
    return false
  }
  for n in saved {
    if !n.is_finite() || n.abs() > 1000000.0 {
      return false
    }
  }
  let near = fn(a : Double, b : Double) { (a - b).abs() <= 0.006 }
  let last = saved.length() - 8
  let check = fn(g : FixedArray[Double], end : Int32, source : Bool) {
    if g.length() % 8 != 0 || end < 3 || end > g.length() / 8 {
      return false
    }
    let i = (end - 2) * 8
    let k = i + 8
    for m in (i - 8)..<(k + 8) {
      if !g[m].is_finite() || g[m].abs() > 1000000.0 {
        return false
      }
    }
    let w = g[i + 2] - g[i]
    let h = g[i + 5]
    if w < 6.0 ||
      w > 32.0 ||
      !near(w, h) ||
      !near(w, g[k + 2] - g[k]) ||
      !near(g[k + 5], h) ||
      !near(g[i + 4], 0.0) ||
      !near(g[k + 4], 0.0) ||
      !near(g[i + 1], g[k + 1]) ||
      !near(g[i + 3], g[i + 1]) ||
      !near(g[k + 1], g[k + 3]) ||
      !near(g[i - 6], g[i]) ||
      !near(g[i - 7], g[i + 1]) ||
      !near(g[i + 2], (g[k] + g[k + 2]) / 2.0) {
      return false
    }
    if !source {
      return true
    }
    // Both corners, baseline and height must match the original stripe.
    near(saved[last + 2], g[i + 2]) &&
    near(saved[last + 6], g[i + 2]) &&
    near(saved[last + 1], saved[last + 3]) &&
    near(saved[last + 5], saved[last + 7]) &&
    near(saved[last], saved[last + 4]) &&
    saved[last] < g[i] &&
    (saved[last + 1] - g[i + 1] - h * g[i + 6]).abs() < 0.08 &&
    (saved[last + 5] - g[i + 1] - h * g[i + 7]).abs() < 0.08
  }
  check(prior, end_a, true) && check(later, end_b, false)
}

///|
/// Treat a change in exactly one byline marker as separate evidence from
/// a changed author name. Star positions are compared, never reordered.
#export_name("singleBylineMark")
pub fn single_byline_mark(before : String, after : String) -> Bool {
  let m = before.length()
  let n = after.length()
  if m < 4 || n < 4 || m > 200 || n > 200 || (m - n).abs() != 1 {
    return false
  }
  let (a, b) = if m > n { (before, after) } else { (after, before) }
  let mut pos = 0
  while pos < b.length() && a[pos] == b[pos] {
    pos += 1
  }
  if pos == 0 || !(a[pos].to_int() is (42 | 8727 | 8224 | 8225)) {
    return false
  }
  while pos < b.length() {
    if a[pos + 1] != b[pos] {
      return false
    }
    pos += 1
  }
  true
}
