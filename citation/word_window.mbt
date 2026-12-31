///|
/// Search for the left and right context of a single printed token.
/// The word between them is rechecked on the destination page rather
/// than reconstructed from a prefix or a dictionary. This API supports
/// manual review only. Never treat a unique lookup as consent to export.
priv struct WordWindow {
  left : String
  right : String
  shape : WordShape
}

///|
fn ReflowPage::word_window(
  self : ReflowPage,
  first : Int32,
  last : Int32,
) -> WordWindow? {
  guard self.page.word_shape(first, last) is Some(shape) else { return None }
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  let radius = 36
  guard self.frame(lo, hi, radius) is Some(frame) else { return None }
  let left = frame[:radius].to_owned()
  let right = frame[frame.length() - radius:].to_owned()
  if left == right ||
    !clean_prose(frame) ||
    self.book.folded.classify(left) != Unique ||
    self.book.folded.classify(right) != Unique {
    return None
  }
  Some({ left, right, shape, })
}

///|
/// Both flanks have to lead to the same page, in the original order.
/// Check the exact spelling even when no intact copy occurs elsewhere.
pub fn ReflowPage::word_page(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  dest : SpellingBook,
) -> Int32? {
  guard self.word_window(first, last) is Some(w) else { return None }
  if dest.folded.classify(w.left) != Unique ||
    dest.folded.classify(w.right) != Unique ||
    dest.credit < dest.units {
    return None
  }
  dest.credit -= dest.units
  for i, text in dest.folded.pages {
    guard text.find(w.left[:]) is Some(at) else { continue }
    guard text.find(w.right[:]) is Some(stop) else { return None }
    let start = at + w.left.length()
    if stop - start == w.shape.letters.length() &&
      text[start:stop] == w.shape.letters[:] {
      return Some(i)
    }
    return None
  }
  None
}

///|
/// Return a complete half-open glyph interval. Refuse partial matches,
/// a new internal hyphen, or a clash of two literal printed spellings.
pub fn ReflowPage::word_span(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
) -> (Int32, Int32)? {
  guard self.word_window(first, last) is Some(w) else { return None }
  guard other.text.find(w.left[:]) is Some(at) else { return None }
  let begin = at + w.left.length()
  guard other.text.find(w.right[:]) is Some(stop) else { return None }
  if stop - begin != w.shape.letters.length() ||
    other.text[begin:stop] != w.shape.letters[:] {
    return None
  }
  let page = other.page
  guard page.glyph_at(other.raw_at[begin]) is Some(a) else { return None }
  guard page.glyph_at(other.raw_at[stop - 1]) is Some(b) else { return None }
  guard other.word_window(a, b + 1) is Some(y) else { return None }
  let x = w.shape
  if w.left != y.left ||
    w.right != y.right ||
    x.letters != y.shape.letters ||
    y.shape.literal ||
    (
      x.literal &&
      (
        x.divide != y.shape.divide ||
        self.page.raw[x.raw_cut] != page.raw[y.shape.raw_cut]
      )
    ) ||
    (!x.literal && x.divide == y.shape.divide) {
    return None
  }
  Some((a, b + 1))
}
