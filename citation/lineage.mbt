///|
/// A quotation can be repeated in a letter, with the same letters but
/// different line endings. Prefer the candidate preserving the physical
/// rhythm of the old paragraph for review only. Do not interpret it
/// as proof that this author or section still owns the quotation.
pub fn ReflowPage::same_lines(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> Bool {
  guard self.interval(first, last) is Some(_) else { return false }
  guard peer.interval(start, end) is Some(_) else { return false }
  let n = last - first
  if n < 10 ||
    n > 320 ||
    n != end - start ||
    self.page.text[first:last] != peer.page.text[start:end] {
    return false
  }
  let old = self.page
  let next = peer.page
  let lo = old.starts[first]
  let hi = old.starts[last]
  let at = next.starts[start]
  let stop = next.starts[end]
  let reach = 72
  if lo < reach ||
    at < reach ||
    hi + reach > old.raw.length() ||
    stop + reach > next.raw.length() ||
    hi - lo != stop - at ||
    old.raw[lo - reach:hi + reach] != next.raw[at - reach:stop + reach] {
    return false
  }
  let mut lines = 0
  for i in (lo - reach)..<(hi + reach) {
    if old.raw[i] == '\n' {
      lines += 1
    }
  }
  lines >= 2 && self.review_quote(first, last, peer, start, end)
}
