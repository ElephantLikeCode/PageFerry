///|
/// Long support for a literal candidate in a conversation. The boundaries
/// and the word separators must be identical in the reading projection.
/// A three-glyph fragment requires at least 96 units on both sides.
pub fn ReflowPage::supported_quotation(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard peer.interval(start, end) is Some((a, b)) else { return false }
  if hi - lo != b - a || self.text[lo:hi] != peer.text[a:b] || first + 3 > last {
    return false
  }
  for shift in [0, -64, 64] {
    if last - first < 4 && shift != 0 {
      continue
    }
    guard self.frame(lo + shift, hi + shift, 96) is Some(s) else { continue }
    guard peer.frame(a + shift, b + shift, 96) is Some(t) else { continue }
    if s == t &&
      clean_prose(s) &&
      self.book.folded.classify(s) == Unique &&
      peer.book.folded.classify(t) == Unique {
      return true
    }
  }
  false
}
