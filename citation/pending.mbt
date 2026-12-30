///|
/// For a *pending* candidate we can often show the actual two printed
/// forms of a word without claiming that the short line preceding a
/// selection belongs to the same section. Never authorise a move here.
/// This read-only query deliberately leaves both search budgets intact.
pub fn ReflowPage::pending_break(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> (String, String)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard peer.interval(start, end) is Some((a, b)) else { return None }
  if hi - lo != b - a || (self.breaks.is_empty() && peer.breaks.is_empty()) {
    return None
  }
  let pad = 32
  guard self.frame(lo, hi, pad) is Some(key) else { return None }
  if peer.frame(a, b, pad) != Some(key) || !clean_prose(key) {
    return None
  }
  // Restrict the example to the common passage. A remote break in an
  // unrelated part of a longer paragraph is not a useful explanation.
  self.nearest_printed_break(first, last, peer, start, end, 16)
}
