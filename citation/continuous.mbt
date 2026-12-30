///|
/// Resolve the selection and the two margins as a single occurrence.
/// In a bibliography the end of a paper title and the proceedings title
/// can each repeat several times even if their combination is unique.
/// This is a proposal only, including when the spelling at the break is
/// ambiguous. The caller must check the reverse projection too.
pub fn ReflowPage::continuous_quote(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
) -> (Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  if hi - lo < 24 || hi - lo > 440 {
    return None
  }
  let wing = 32
  guard self.frame(lo, hi, wing) is Some(whole) else { return None }
  if !clean_prose(whole) ||
    self.book.folded.classify(whole) != Unique ||
    peer.book.folded.classify(whole) != Unique {
    return None
  }
  guard peer.text.find(whole[:]) is Some(from) else { return None }
  let left = from + wing
  let right = left + (hi - lo)
  if self.cuts_in(lo - wing, hi + wing) ==
    peer.cuts_in(left - wing, right + wing) {
    return None
  }
  // At least one side must agree for a further 32 characters.
  let earlier = clip_run(self.text, peer.text, lo, left, true)
  let later = clip_run(self.text, peer.text, hi, right, false)
  if earlier < 64 && later < 64 {
    return None
  }
  guard peer.page.glyph_at(peer.raw_at[left]) is Some(i) else { return None }
  guard peer.page.glyph_at(peer.raw_at[right - 1]) is Some(j) else {
    return None
  }
  let mut stop = j + 1
  while stop < peer.page.text.length() && !peer.page.edge(stop) {
    stop += 1
  }
  guard peer.interval(i, stop) is Some((a, b)) else { return None }
  if left != a || right != b {
    return None
  }
  Some((i, stop))
}
