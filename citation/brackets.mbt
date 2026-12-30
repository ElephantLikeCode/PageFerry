///|
/// The original matcher may follow the wrong half of a repeated sentence.
/// Require independent agreement of two pieces spanning the *edges* of
/// the quotation. Even a perfect return trip only creates a suggestion.
fn ReflowPage::brackets(
  self : ReflowPage,
  first : Int32,
  last : Int32,
) -> (String, String, Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  if hi - lo < 72 || !clean_prose(self.text[lo:hi].to_owned()) {
    return None
  }
  guard self.frame(lo, hi, 26) is Some(frame) else { return None }
  let left = frame[:46].to_owned()
  let right = frame[frame.length() - 46:].to_owned()
  if self.book.folded.classify(left) != Unique ||
    self.book.folded.classify(right) != Unique {
    return None
  }
  Some((left, right, lo, hi))
}

///|
pub fn ReflowPage::bracket_page(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : SpellingBook,
) -> Int32? {
  guard self.brackets(first, last) is Some((left, right, _, _)) else {
    return None
  }
  if peer.folded.classify(left) != Unique ||
    peer.folded.classify(right) != Unique ||
    peer.credit < peer.units {
    return None
  }
  peer.credit -= peer.units
  for i, s in peer.folded.pages {
    if s.contains(left[:]) {
      return Some(i)
    }
  }
  None
}

///|
/// Allow a single missing gap after a period before a capital or one
/// change of double-quote direction. A space *inside* a word, changed
/// minus, prime or decimal point must not match this rule.
fn period_gap(short : String, long : String) -> Bool {
  if long.length() != short.length() + 1 {
    return false
  }
  for i in 2..<short.length() {
    if short[i - 1] == '.' &&
      lower_at(short, i - 2) &&
      short[i].to_int() is (65..<=90) &&
      long[i] == ' ' &&
      short[:i] == long[:i] &&
      short[i:] == long[i + 1:] {
      return true
    }
  }
  false
}

///|
fn punctuation_only(left : String, right : String) -> Bool {
  if left.length() < right.length() {
    return period_gap(left, right)
  }
  if right.length() < left.length() {
    return period_gap(right, left)
  }
  let mut n = 0
  for i in 0..<left.length() {
    if left[i] == right[i] {
      continue
    }
    if n != 0 ||
      !((left[i] == '“' && right[i] == '”') ||
      (left[i] == '”' && right[i] == '“')) {
      return false
    }
    n += 1
  }
  true
}

///|
/// Check a complete, unique context at each end, at least 20 units of
/// the quote and 26 of the adjoining text. Map back to printed glyphs
/// on the second sheet. Do not extend over a discretionary dash.
pub fn ReflowPage::bracket_range(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
) -> (Int32, Int32)? {
  guard self.brackets(first, last) is Some((left, right, lo, hi)) else {
    return None
  }
  guard peer.text.find(left[:]) is Some(i) else { return None }
  guard peer.text.find(right[:]) is Some(j) else { return None }
  let start = i + 26
  let end = j + 20
  if peer.book.folded.classify(left) != Unique ||
    peer.book.folded.classify(right) != Unique {
    return None
  }
  self.test_bounds(lo, hi, peer, start, end)
}

///|
fn ReflowPage::test_bounds(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> (Int32, Int32)? {
  if end - start < 72 ||
    end - start > 620 ||
    self.cuts_in(lo, hi) == peer.cuts_in(start, end) ||
    !punctuation_only(
      self.text[lo:hi].to_owned(),
      peer.text[start:end].to_owned(),
    ) {
    return None
  }
  let sheet = peer.page
  guard sheet.glyph_at(peer.raw_at[start]) is Some(x) else { return None }
  guard sheet.glyph_at(peer.raw_at[end - 1]) is Some(y) else { return None }
  let mut stop = y + 1
  while stop < sheet.text.length() && !sheet.edge(stop) {
    stop += 1
  }
  guard peer.interval(x, stop) is Some((a, b)) else { return None }
  if start != a || end != b {
    return None
  }
  Some((x, stop))
}

///|
/// An edited opening double quote can make both sentence fragments
/// ambiguous by themselves. Check a complete quotation plus both
/// neighbours, across every page. No regular punctuation is removed.
fn SpellingBook::find_quotation(self : SpellingBook, key : String) -> Int32? {
  if self.credit < self.units {
    return None
  }
  self.credit -= self.units
  let mut answer = None
  for k, raw in self.folded.pages {
    let text = raw.replace_all(old="“", new="”")
    guard text.find(key[:]) is Some(at) else { continue }
    if answer is Some(_) || text[at + 1:].contains(key[:]) {
      return None
    }
    answer = Some(k)
  }
  answer
}

///|
fn ReflowPage::quote_key(
  self : ReflowPage,
  first : Int32,
  last : Int32,
) -> (String, Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  if hi - lo < 72 ||
    !clean_prose(self.text[lo:hi].to_owned()) ||
    (!self.text[lo:hi].contains("“") && !self.text[lo:hi].contains("”")) {
    return None
  }
  guard self.frame(lo, hi, 26) is Some(frame) else { return None }
  let key = frame.replace_all(old="“", new="”")
  guard self.book.find_quotation(key) is Some(_) else { return None }
  Some((key, lo, hi))
}

///|
pub fn ReflowPage::curly_page(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : SpellingBook,
) -> Int32? {
  guard self.quote_key(first, last) is Some((key, _, _)) else { return None }
  other.find_quotation(key)
}

///|
pub fn ReflowPage::curly_range(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
) -> (Int32, Int32)? {
  guard self.quote_key(first, last) is Some((key, lo, hi)) else { return None }
  guard other.book.find_quotation(key) is Some(_) else { return None }
  guard other.text.replace_all(old="“", new="”").find(key[:]) is Some(at) else {
    return None
  }
  let start = at + 26
  let end = start + hi - lo
  if self.text[lo:hi] == other.text[start:end] {
    return None
  }
  self.test_bounds(lo, hi, other, start, end)
}

///|
/// A number is a hint only when the whole region around a short formula
/// matches and is unique after reflow. Never set a chosen or writable flag.
pub fn ReflowPage::display_frame(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard peer.interval(start, end) is Some((a, b)) else { return false }
  if hi - lo > 48 || hi - lo != b - a || self.text[lo:hi] != peer.text[a:b] {
    return false
  }
  guard self.frame(lo, hi, 72) is Some(key) else { return false }
  guard peer.frame(a, b, 72) is Some(other) else { return false }
  key == other &&
  self.book.folded.classify(key) == Unique &&
  peer.book.folded.classify(key) == Unique
}
