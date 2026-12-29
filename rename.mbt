///|
/// Locate one repeated substitution and its invariant immediate context.
/// Offset triples in the result are [line, old-change-start, old-change-end].
/// The first two integers describe the shared context on the left and right.
/// This is a proposal for a HUMAN decision. Repetition never establishes
/// that the old and the new name denote the same person, place or role.
pub fn repeated_edit(
  left : Array[String],
  right : Array[String],
) -> Array[Int32] {
  let n = left.length()
  if n < 4 || n > 160 || n != right.length() || left[0] == right[0] {
    return []
  }
  let out = [0, 0]
  let mut old = ""
  let mut next = ""
  let mut before = ""
  let mut after = ""
  for i, src in left {
    let dst = right[i]
    let a = src.length()
    let b = dst.length()
    if a > 360 || b > 360 || a == 0 || b == 0 {
      return []
    }
    if src == dst {
      continue
    }
    let length = a.min(b)
    let mut lo = 0
    while lo < length && src[lo] == dst[lo] {
      lo += 1
    }
    let mut tail = 0
    while tail < length - lo && src[a - 1 - tail] == dst[b - 1 - tail] {
      tail += 1
    }
    if a - tail - lo > 42 || b - tail - lo > 42 {
      return []
    }
    let u = cut(src, lo, a - tail)
    let v = cut(dst, lo, b - tail)
    if i == 0 {
      old = u
      next = v
      before = cut(src, lo - 28, lo)
      after = cut(src, a - tail, a - tail + 28)
    } else {
      if old != u || next != v {
        return []
      }
      let k = before.length()
      let mut l = 0
      while l < lo && l < k && src[lo - 1 - l] == before[k - 1 - l] {
        l += 1
      }
      before = cut(before, k - l, k)
      let mut r = 0
      while r < tail && r < after.length() && src[a - tail + r] == after[r] {
        r += 1
      }
      after = cut(after, 0, r)
    }
    out.push(i)
    out.push(lo)
    out.push(a - tail)
  }
  if out.length() < 11 ||
    before.length() + after.length() + old.length().min(next.length()) < 2 {
    return []
  }
  out[0] = before.length()
  out[1] = after.length()
  out
}
