///|
/// Verify a literal hyphen in a reflowed word after the calling application
/// has checked the section history. Require a stable appearance of nearby
/// headings, two unambiguous flanks and a round trip to the exact glyph
/// intervals. A possible productive prefix needs an unbroken dashed
/// printing in both books. Never use a stripped spelling as that witness.
pub fn ReflowPage::printed_pair(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
  start : Int32,
  end : Int32,
  prior : Int32,
  revised : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  if !self.anchored_compound(first, last, other, start, end, g, h) ||
    !self.page.same_display_titles(first, other.page, start, g, h) ||
    !((g[first * 8 + 5] - h[start * 8 + 5]).abs() <= g[first * 8 + 5] * 0.12) {
    return false
  }
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard other.interval(start, end) is Some((a, b)) else { return false }
  if !self.same_lead(first, lo, prior, other, a) ||
    !other.same_lead(start, a, revised, self, lo) {
    return false
  }
  guard self.page.literal_token(first, last, g) is Some(x) else { return false }
  let l = x.spelling[:x.offset].to_owned().to_lower()
  let r = x.spelling[x.offset + 1:].to_owned().to_lower()
  if ambiguous_prefix(l) &&
    (
      !self.book.kept_dash(l, r, x.spelling) ||
      !other.book.kept_dash(l, r, x.spelling)
    ) {
    return false
  }
  guard self.review_location(first, last, other.book) is Some((p, i, j)) else {
    return false
  }
  guard other.review_location(start, end, self.book) is Some((q, k, m)) else {
    return false
  }
  other.book.raw[p] == other.page.raw &&
  self.book.raw[q] == self.page.raw &&
  (a, b) == (i, j) &&
  (lo, hi) == (k, m) &&
  other.review_interval(i, j) == Some((start, end)) &&
  self.review_interval(k, m) == Some((first, last))
}
