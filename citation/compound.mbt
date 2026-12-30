///|
/// One visible hyphen survives in both editions. Only one has a line
/// ending after it. Never remove the hyphen when comparing the words.
/// An ASCII compound can itself carry meaning (e.g. re-cover, recover).
fn Passage::hyphen_copy(
  wrapped : Passage,
  straight : Passage,
  primary : SpellingBook,
  secondary : SpellingBook,
  grid : FixedArray[Double],
  n : Int32,
) -> Bool {
  let page = wrapped.page
  let other = straight.page
  let mut found = false
  let lo = wrapped.first - n
  let hi = wrapped.last + n
  let delta = straight.first - wrapped.first
  for i in lo..<hi {
    let r = page.starts[i]
    if page.raw[r].to_int() is (0x2d | 0x2010) &&
      r + 1 < page.raw.length() &&
      page.raw[r + 1].to_int() == 10 {
      if found || i < wrapped.first || i >= wrapped.last {
        return false
      }
      let peer_index = i + delta
      if !page.same_compound(other, i, peer_index, grid, primary, secondary) {
        return false
      }
      // Require the whole compound, including both parts, under the
      // highlighter. Fragments are handled by the border check.
      let mut a = i
      let mut b = i + 1
      while a > 0 &&
            lower_at(page.raw, page.starts[a - 1]) &&
            page.starts[a - 1] + 1 == page.starts[a] {
        a -= 1
      }
      while b < hi &&
            lower_at(page.raw, page.starts[b]) &&
            (b == i + 1 || page.starts[b - 1] + 1 == page.starts[b]) {
        b += 1
      }
      if a < wrapped.first || b > wrapped.last {
        return false
      }
      // Match written context including punctuation and case. The one
      // approved line ending is the only edit within the two windows.
      let a0 = page.starts[lo]
      let a1 = page.starts[hi]
      let joined = page.raw[a0:r + 1].to_owned() + page.raw[r + 2:a1].to_owned()
      let peer = other.display(lo + delta, hi + delta)
      if printed_words(joined) != printed_words(peer) ||
        !quote_characters(printed_words(peer)) {
        return false
      }
      found = true
    }
  }
  found
}

///|
/// The search proposing a location and its remaining budget are
/// independent of this check. A competing passage blocks the proof.
pub fn Passage::keeps_hyphen(
  left : Passage,
  right : Passage,
  old : PassageIndex,
  next : PassageIndex,
  book : SpellingBook,
  peer : SpellingBook,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  let count = left.last - left.first
  let n = 40
  if count < 5 ||
    count > 200 ||
    right.last - right.first != count ||
    !left.clean_edges(n, n) ||
    !right.clean_edges(n, n) ||
    g.length() != left.page.text.length() * 8 ||
    h.length() != right.page.text.length() * 8 {
    return false
  }
  let context = left.page.text[left.first - n:left.last + n].to_owned()
  if right.page.text[right.first - n:right.last + n] != context[:] ||
    (
      !left.hyphen_copy(right, book, peer, g, n) &&
      !right.hyphen_copy(left, peer, book, h, n)
    ) {
    return false
  }
  old.classify(context) == Unique && next.classify(context) == Unique
}
