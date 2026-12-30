///|
/// Prefer an already available literal quotation in the review panel
/// when its printed text and both read-through flanks are unique in
/// both documents. This cannot establish that a section still owns it.
/// Keep all alternatives and ask the reader to decide.
pub fn ReflowPage::review_quote(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard peer.interval(start, end) is Some((a, b)) else { return false }
  if hi - lo != b - a ||
    last - first < 4 ||
    self.page.words(first, last) != peer.page.words(start, end) {
    return false
  }
  // Don't require ordinary English prose around an equation or citation.
  // If a nearby word changed on one side, compensate with a longer run
  // on the other. Both endpoints must map to original printed glyphs.
  for reach in [(32, 32), (20, 80), (80, 20)] {
    let (left, right) = reach
    let i = lo - left
    let j = hi + right
    let u = a - left
    let v = b + right
    if i < 0 ||
      u < 0 ||
      j > self.text.length() ||
      v > peer.text.length() ||
      self.text[i:j] != peer.text[u:v] ||
      (i > 0 && self.raw_at[i - 1] == self.raw_at[i]) ||
      (u > 0 && peer.raw_at[u - 1] == peer.raw_at[u]) ||
      (j < self.text.length() && self.raw_at[j - 1] == self.raw_at[j]) ||
      (v < peer.text.length() && peer.raw_at[v - 1] == peer.raw_at[v]) {
      continue
    }
    let key = self.text[i:j].to_owned()
    if !quote_characters(key) ||
      self.book.folded.classify(key) != Unique ||
      peer.book.folded.classify(key) != Unique {
      continue
    }
    return self.page.glyph_at(self.raw_at[lo]) == Some(first) &&
      peer.page.glyph_at(peer.raw_at[a]) == Some(start)
  }
  false
}

///|
fn quote_characters(s : String) -> Bool {
  let mut letters = 0
  let mut spaces = 0
  for c in s {
    if c.to_int()
      is (0..<=31
      | 0x7f..<=0x9f
      | 0x200b..<=0x200f
      | 0x202a..<=0x202e
      | 0x2066..<=0x2069
      | 0xfffd) {
      return false
    }
    if alphabetic(c.to_int()) {
      letters += 1
    }
    if c == ' ' {
      spaces += 1
    }
  }
  letters >= 12 && spaces >= 3
}
