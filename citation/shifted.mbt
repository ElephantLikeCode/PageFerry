///|
/// A highlight close to a page boundary can have little text on one
/// side and a full paragraph on the other. Shift the verification window
/// while keeping at least 48 characters and prose on the shorter side.
/// Verify *every* break in the longer window just as for the centered
/// comparison. A distant change alone cannot justify acceptance.
pub fn ReflowPage::offset_wrap(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard peer.interval(start, end) is Some((u, v)) else { return false }
  if hi - lo != v - u || (self.breaks.is_empty() && peer.breaks.is_empty()) {
    return false
  }
  for shift in [-48, 48] {
    let n = 96
    guard self.frame(lo + shift, hi + shift, n) is Some(key) else { continue }
    guard peer.frame(u + shift, v + shift, n) is Some(other) else { continue }
    if key != other ||
      !clean_prose(key) ||
      !quote_characters(key[:n - shift].to_owned()) ||
      !quote_characters(key[key.length() - n - shift:].to_owned()) ||
      self.book.folded.classify(key) != Unique ||
      peer.book.folded.classify(key) != Unique {
      continue
    }
    guard self.proofs(lo + shift, hi + shift, n, before, peer) is Some(a) else {
      continue
    }
    guard peer.proofs(u + shift, v + shift, n, after, self) is Some(b) else {
      continue
    }
    if a == b {
      continue
    }
    let relevant = fn(d : Int32) {
      d + shift >= -24 && d + shift <= hi - lo + 24
    }
    if a.filter(relevant) != b.filter(relevant) {
      return true
    }
  }
  false
}
