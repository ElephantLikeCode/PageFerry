///|
/// A cut **outside** the selected words is evidence about the location
/// only. Never infer a missing dash inside a highlight from the other
/// edition alone. Check both vocabularies for an explicit compound or
/// an alternative reading as two words. Reject ambiguous affixes.
fn SpellingBook::side_screen(
  self : SpellingBook,
  l : String,
  r : String,
) -> Bool {
  if l.length() < 3 ||
    r.length() < 3 ||
    l.length() + r.length() < 7 ||
    !plain_half(l) ||
    !plain_half(r) ||
    ambiguous_prefix(l) {
    return false
  }
  let key = "side:" + l + "/" + r
  if self.known.get(key) is Some(t) {
    return t
  }
  if self.credit < self.units || self.known.length() >= 512 {
    return false
  }
  self.credit -= self.units
  let mut left = false
  let mut right = false
  for raw in self.raw {
    let s = raw.to_lower()
    for d in ["-", "‐", "‑", "−", "–", "—", "\u{00ad}", " "] {
      if s.contains((l + d + r)[:]) {
        self.known[key] = false
        return false
      }
    }
    if !left && simple_copy(s, l) {
      left = true
    }
    if !right && simple_copy(s, r) {
      right = true
    }
    if left && right {
      self.known[key] = false
      return false
    }
  }
  self.known[key] = true
  true
}

///|
/// Compare punctuation and letters separately from where a word was
/// wrapped. Equal line ends can be compared literally. A moved one
/// needs either the usual two witnesses, or one physically confirmed
/// wrap strictly outside the selected words, paired with the complete
/// literal at its corresponding position in the other document.
fn ReflowPage::side_cuts(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
  peer : ReflowPage,
  origin : Int32,
  grid : FixedArray[Double],
) -> Int32? {
  if grid.length() != self.page.text.length() * 8 {
    return None
  }
  let mut count = 0
  let mut paired = 0
  for (offset, raw) in self.breaks {
    if offset < lo - 96 {
      continue
    }
    if offset >= hi + 96 {
      break
    }
    count += 1
    if count > 6 {
      return None
    }
    let at = origin + offset - lo
    if peer.breaks.any(t => {
        t.0 == at && self.page.raw[raw] == peer.page.raw[t.1]
      }) {
      continue
    }
    guard self.page.continuation(raw, grid, true) is Some((l, r)) else {
      return None
    }
    if self.book.attests(l, r) && peer.book.attests(l, r) {
      continue
    }
    if !(offset + r.length() < lo || offset - l.length() > hi) {
      return None
    }
    guard peer.word_at(at) is Some((word, literal)) else { return None }
    if literal != word ||
      word != l + r ||
      offset - l.length() < lo - 120 ||
      offset + r.length() > hi + 120 ||
      !self.book.side_screen(l, r) ||
      !peer.book.side_screen(l, r) {
      return None
    }
    paired += 1
  }
  Some(paired)
}

///|
/// Two independent context anchors. Each side of the selection must
/// occur exactly once in each edition and the whole passage must
/// survive, including case, spaces, numbers, signs and punctuation.
/// Leave the outer 24 characters for checking whole words near the edge.
pub fn ReflowPage::unchanged_interval(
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
  guard peer.interval(start, end) is Some((i, j)) else { return false }
  if hi - lo != j - i ||
    hi - lo < 8 ||
    last - first < 8 ||
    end - start < 8 ||
    self.page.text[first:last] != peer.page.text[start:end] ||
    self.text[lo:hi] != peer.text[i:j] {
    return false
  }
  let wing = 120
  guard self.frame(lo, hi, wing) is Some(center) else { return false }
  guard peer.frame(i, j, wing) is Some(match_text) else { return false }
  if center != match_text || !clean_prose(center) {
    return false
  }
  let a = self.text[lo - wing:lo].to_owned()
  let b = self.text[hi:hi + wing].to_owned()
  if a == b {
    return false
  }
  for part in [a, b] {
    if !clean_prose(part) ||
      self.book.folded.classify(part) != Unique ||
      peer.book.folded.classify(part) != Unique {
      return false
    }
  }
  guard self.side_cuts(lo, hi, peer, i, before) is Some(u) else { return false }
  guard peer.side_cuts(i, j, self, lo, after) is Some(v) else { return false }
  u + v <= 2
}
