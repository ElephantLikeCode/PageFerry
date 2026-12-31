///|
/// Check a short word in a much longer, unedited passage. The text alone
/// does not prove the word: require an intact printing elsewhere in each
/// edition and physical evidence for the line break. The caller supplies
/// the earliest unmatched possible heading on each page, or -1 if none.
pub fn ReflowPage::word_passage(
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
  guard self.page.word_shape(first, last) is Some(x) else { return false }
  guard other.page.word_shape(start, end) is Some(y) else { return false }
  if x.letters != y.letters ||
    x.letters != x.letters.to_lower() ||
    x.divide == y.divide ||
    x.literal ||
    y.literal ||
    !self.word_grid(first, last, x, g) ||
    !other.word_grid(start, end, y, h) ||
    !((g[first * 8 + 5] - h[start * 8 + 5]).abs() <= g[first * 8 + 5] * 0.12) {
    return false
  }
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard other.interval(start, end) is Some((a, b)) else { return false }
  let wing = 64
  guard self.frame(lo, hi, wing) is Some(p) else { return false }
  guard other.frame(a, b, wing) is Some(q) else { return false }
  if p != q ||
    self.text[lo:hi] != x.letters[:] ||
    other.text[a:b] != y.letters[:] {
    return false
  }
  let left = p[:wing].to_owned()
  let right = p[p.length() - wing:].to_owned()
  if left == right {
    return false
  }
  for edge in [left, right] {
    if !clean_prose(edge) ||
      self.book.folded.classify(edge) != Unique ||
      other.book.folded.classify(edge) != Unique {
      return false
    }
  }
  // Use the next sentence boundary after each flank as a veto.
  // The two unique 64-character flanks apply even to a short sentence.
  let lead = checked_radius(
    self.text,
    other.text,
    lo - wing - 1,
    a - wing - 1,
    -1,
  )
  let tail = checked_radius(self.text, other.text, hi + wing, b + wing, 1)
  if lead == 0 || tail == 0 {
    return false
  }
  for w in [x, y] {
    if w.divide < 0 {
      continue
    }
    let l = w.letters[:w.divide].to_owned()
    let r = w.letters[w.divide:].to_owned()
    if !self.book.attests(l, r) || !other.book.attests(l, r) {
      return false
    }
  }
  if !self.same_lead(first, lo, prior, other, a) ||
    !other.same_lead(start, a, revised, self, lo) {
    return false
  }
  // Require independent spelling and column checks for other breaks
  // in the inner 36 units. More distant text is only a locator.
  self.compound_flanks(lo, hi, other, a, b, 36, 36, g, x.raw_cut) &&
  other.compound_flanks(a, b, self, lo, hi, 36, 36, h, y.raw_cut)
}

///|
/// A potential heading can be a sentence rewrapped in the middle.
/// Its full reading context has to agree with the other edition from
/// before the first disputed line all the way to the marked word.
fn ReflowPage::same_lead(
  self : ReflowPage,
  first : Int32,
  lo : Int32,
  index : Int32,
  peer : ReflowPage,
  dest : Int32,
) -> Bool {
  if index == -1 {
    return true
  }
  if index < 0 ||
    index >= first ||
    self.page.lines[self.page.line_at(index)] != index {
    return false
  }
  let at = self.offset(self.page.starts[index])
  let distance = lo - at + 24
  if at < 24 || distance < 25 || distance > 2400 || dest < distance {
    return false
  }
  self.text[at - 24:lo] == peer.text[dest - distance:dest]
}
