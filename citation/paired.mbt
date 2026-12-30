///|
/// If a line of paragraph prose was mistaken for a short heading, use
/// two complete, independently unique stretches of text. Ordinary
/// changes to words, punctuation, case or a reference number must stop
/// the transfer. A repeated boilerplate paragraph must also stop it.
pub fn ReflowPage::paired_margins(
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
  guard peer.interval(start, end) is Some((a, b)) else { return false }
  if hi - lo != b - a || hi - lo < 12 || hi - lo > 300 {
    return false
  }
  let wing = 160
  guard self.frame(lo, hi, wing) is Some(span) else { return false }
  guard peer.frame(a, b, wing) is Some(other) else { return false }
  if span != other ||
    self.cuts_in(lo - 72, hi + 72) == peer.cuts_in(a - 72, b + 72) {
    return false
  }
  let l = span[:wing].to_owned()
  let r = span[span.length() - wing:].to_owned()
  if l == r {
    return false
  }
  for text in [l, r] {
    if !clean_prose(text) ||
      self.book.folded.classify(text) != Unique ||
      peer.book.folded.classify(text) != Unique {
      return false
    }
  }
  // A word inside the selected passage always needs two independent
  // unbroken attestations or the same literal break. Nothing here
  // broadens the one-attestation rule for *external* words.
  guard self.side_cuts(lo, hi, peer, a, before) is Some(x) else { return false }
  guard peer.side_cuts(a, b, self, lo, after) is Some(y) else { return false }
  if x + y > 2 {
    return false
  }
  if self.cuts_in(lo, hi) != peer.cuts_in(a, b) {
    return self.compare_wrap(first, last, peer, start, end, before, after) ==
      VerifiedWrap
  }
  self.page.text[first:last] == peer.page.text[start:end]
}
