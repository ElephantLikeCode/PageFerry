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
/// When one edition lacks a second spelling of the word, a short
/// line in the middle of a wide paragraph is not layout evidence.
/// Estimate the column edge from other lines with matching type,
/// baselines, and left margins. Reject a line if the suffix could fit.
fn PrintedPage::filled_column(
  p : PrintedPage,
  raw : Int32,
  grid : FixedArray[Double],
  suffix : Int32,
) -> Bool {
  guard p.glyph_at(raw) is Some(h) else { return false }
  let mut row = -1
  for i in 1..<p.lines.length() {
    if p.lines[i] == h + 1 {
      row = i - 1
      break
    }
  }
  if row < 0 || suffix < 2 || h + suffix >= p.text.length() {
    return false
  }
  let em = grid[h * 8 + 5]
  let x = grid[p.lines[row] * 8]
  let y = grid[h * 8 + 1]
  let right = grid[h * 8 + 2]
  let step = y - grid[(h + 1) * 8 + 1]
  let need = grid[(h + suffix) * 8 + 2] -
    grid[(h + 1) * 8] -
    grid[h * 8 + 2] +
    grid[h * 8]
  if !(em >= 4.0 &&
    em <= 32.0 &&
    right - x >= 12.0 * em &&
    need >= 0.5 * em &&
    step >= 0.78 * em &&
    step <= 1.82 * em) {
    return false
  }
  let mut near = 0
  for off in [-3, -2, -1, 1, 2, 3] {
    let i = row + off
    if i < 0 || i >= p.lines.length() {
      continue
    }
    let first = p.lines[i]
    let last = p.limit(i) - 1
    if last - first < 10 ||
      !((grid[first * 8] - x).abs() <= 1.5 * em &&
      (grid[first * 8 + 1] - y + off.to_double() * step).abs() <= 0.25 * em &&
      (grid[first * 8 + 1] - grid[last * 8 + 1]).abs() <= 0.1 * em &&
      (grid[first * 8 + 5] - em).abs() <= 0.10 * em &&
      (grid[last * 8 + 5] - em).abs() <= 0.10 * em) {
      continue
    }
    let gap = grid[last * 8 + 2] - right
    if gap > need + 0.25 * em || gap > 2.2 * em {
      return false
    }
    if gap.abs() <= 1.8 * em {
      near += 1
    }
  }
  near >= 2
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
      !self.page.filled_column(raw, grid, r.length()) ||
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
