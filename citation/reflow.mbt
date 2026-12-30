///|
/// A reversible, page-local view of the words as they would be read
/// without discretionary line breaks. Each unit maps back to its printed
/// origin. It is a search aid, never evidence of a safe transfer by itself.
struct ReflowPage {
  page : PrintedPage
  book : SpellingBook
  text : String
  raw_at : Array[Int32]
  breaks : Array[(Int32, Int32)]
}

///|
/// Construct only for a page from this spelling book. The projection
/// must agree with the independently built whole-book occurrence index.
/// An unsupported writing system or a budget failure leaves the normal
/// reader in control.
pub fn SpellingBook::reflow_page(
  self : SpellingBook,
  number : Int32,
  page : PrintedPage,
) -> ReflowPage? {
  let raw = page.raw
  if number < 0 ||
    number >= self.raw.length() ||
    raw != self.raw[number] ||
    raw.length() > 80000 ||
    page.lines.length() > 2400 {
    return None
  }
  let text = StringBuilder()
  let indices = []
  let breaks = []
  let mut pos = 0
  let mut skip = 0
  let mut space = -1
  for ch in raw {
    let here = pos
    let width = if ch.to_int() > 0xffff { 2 } else { 1 }
    pos += width
    if here < skip {
      continue
    }
    if small_gap(raw, here) {
      if !indices.is_empty() && space < 0 {
        space = here
      }
      continue
    }
    if line_dash(raw, here) {
      breaks.push((indices.length(), here))
      skip = here + 2
      continue
    }
    if space >= 0 {
      indices.push(space)
      text.write_char(' ')
      space = -1
    }
    let size = match ch {
      'ﬀ' | 'ﬁ' | 'ﬂ' => 2
      'ﬃ' | 'ﬄ' => 3
      _ => width
    }
    if size > width {
      text.write_string(expand_type(raw[here:pos].to_owned()))
    } else {
      text.write_char(ch)
    }
    for _ in 0..<size {
      indices.push(here)
    }
  }
  let flat = text.to_string()
  if flat.length() != indices.length() || flat != self.folded.pages[number] {
    return None
  }
  Some({ page, book: self, text: flat, raw_at: indices, breaks, })
}

///|
fn ReflowPage::offset(self : ReflowPage, raw : Int32) -> Int32 {
  let mut lo = 0
  let mut hi = self.raw_at.length()
  while lo < hi {
    let mid = (lo + hi) / 2
    if self.raw_at[mid] < raw {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  lo
}

///|
/// Look up a printed glyph, never the interior of a ligature.
fn PrintedPage::glyph_at(self : PrintedPage, raw : Int32) -> Int32? {
  let mut lo = 0
  let mut hi = self.text.length()
  while lo < hi {
    let mid = (lo + hi) / 2
    if self.starts[mid] < raw {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  if lo < self.text.length() && self.starts[lo] == raw {
    Some(lo)
  } else {
    None
  }
}

///|
/// Half-open printed glyphs -> half-open reading offsets. Whitespace
/// after the last glyph is outside the selection. A highlighted dash at
/// an edge must not silently vanish.
fn ReflowPage::interval(
  self : ReflowPage,
  first : Int32,
  last : Int32,
) -> (Int32, Int32)? {
  let p = self.page
  if !p.contains(first, last) ||
    last - first > 440 ||
    line_dash(p.raw, p.starts[first]) ||
    line_dash(p.raw, p.starts[last - 1]) {
    return None
  }
  let lo = self.offset(p.starts[first])
  let mut hi = self.offset(p.starts[last])
  if hi > lo && self.text[hi - 1] == ' ' {
    hi -= 1
  }
  if hi - lo < 3 ||
    hi - lo > 620 ||
    self.raw_at[lo] != p.starts[first] ||
    self.raw_at[hi - 1] != p.starts[last - 1] {
    return None
  }
  Some((lo, hi))
}

///|
fn ReflowPage::frame(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
  width : Int32,
) -> String? {
  let i = lo - width
  let j = hi + width
  if i < 0 ||
    j > self.text.length() ||
    (i > 0 && self.raw_at[i - 1] == self.raw_at[i]) ||
    (j < self.text.length() && self.raw_at[j - 1] == self.raw_at[j]) {
    return None
  }
  Some(self.text[i:j].to_owned())
}

///|
/// An independent lookup for highlights starting *inside* a broken word.
/// A missing endpoint or either book containing two copies vetoes the
/// suggestion. The caller must still verify geometry, headings and edits.
pub fn ReflowPage::suggest(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
) -> (Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  let pad = 32
  guard self.frame(lo, hi, pad) is Some(key) else { return None }
  guard target.text.find(key[:]) is Some(at) else { return None }
  if self.book.folded.classify(key) != Unique ||
    target.book.folded.classify(key) != Unique {
    return None
  }
  let a = at + pad
  let b = a + hi - lo
  let p = target.page
  guard p.glyph_at(target.raw_at[a]) is Some(start) else { return None }
  guard p.glyph_at(target.raw_at[b - 1]) is Some(index) else { return None }
  let mut end = index + 1
  while end < p.text.length() && !p.edge(end) {
    end += 1
  }
  guard target.interval(start, end) is Some((u, v)) else { return None }
  if u == a && v == b {
    Some((start, end))
  } else {
    None
  }
}

///|
/// Find a unique page for a reader-only suggestion. This extra search
/// is intentionally debited separately. It cannot authorise a transfer:
/// the viewer must still map to real glyphs and check the reverse trip.
pub fn ReflowPage::suggest_page(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : SpellingBook,
) -> Int32? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard self.frame(lo, hi, 32) is Some(key) else { return None }
  if !clean_prose(key) ||
    self.book.folded.classify(key) != Unique ||
    target.folded.classify(key) != Unique ||
    target.credit < target.units {
    return None
  }
  target.credit -= target.units
  for i, s in target.folded.pages {
    if s.contains(key[:]) {
      return Some(i)
    }
  }
  None
}

///|
/// Both pieces of each joined word must sit in a real continuation
/// column and have independent, intact copies in the two editions.
fn ReflowPage::proofs(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
  pad : Int32,
  grid : FixedArray[Double],
  other : ReflowPage,
) -> Array[Int32]? {
  if grid.length() != self.page.text.length() * 8 {
    return None
  }
  let positions = []
  for item in self.breaks {
    let (offset, raw) = item
    if offset >= hi + pad {
      break
    }
    if offset >= lo - pad {
      // An uneven right margin is common in a left-aligned paragraph.
      // With a long frame we can instead check four lines of baselines,
      // glyph spacing, type size and column origin on the original grid.
      if positions.length() >= 6 ||
        !self.page.physical_cut(raw, grid, self.book, other.book, pad >= 72) {
        return None
      }
      positions.push(offset - lo)
    }
  }
  Some(positions)
}

///|
/// A precise correspondence is distinct from permission to auto-apply.
/// A short verified frame can populate the review panel. Only the longer
/// frame can support automation, and PDF-specific vetoes still apply.
#derive(Eq, Debug)
pub(all) enum WrapEvidence {
  Unresolved
  CheckContext
  VerifiedWrap
}

///|
pub fn ReflowPage::compare_wrap(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
  start : Int32,
  end : Int32,
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> WrapEvidence {
  guard self.interval(first, last) is Some((lo, hi)) else { return Unresolved }
  guard target.interval(start, end) is Some((a, b)) else { return Unresolved }
  if hi - lo != b - a || (self.breaks.is_empty() && target.breaks.is_empty()) {
    return Unresolved
  }
  for w in [72, 32] {
    guard self.frame(lo, hi, w) is Some(key) else { continue }
    guard target.frame(a, b, w) is Some(peer) else { continue }
    if key != peer ||
      !clean_prose(key) ||
      self.book.folded.classify(key) != Unique ||
      target.book.folded.classify(key) != Unique {
      continue
    }
    guard self.proofs(lo, hi, w, before, target) is Some(x) else { continue }
    guard target.proofs(a, b, w, after, self) is Some(y) else { continue }
    if x == y {
      continue
    }
    if w == 72 &&
      clean_prose(key[:w].to_owned()) &&
      clean_prose(key[key.length() - w:].to_owned()) {
      return VerifiedWrap
    }
    return CheckContext
  }
  Unresolved
}

///|
/// Recover one complete printed word for the review panel. The viewer
/// can present an actual line end inside a word even if the selected
/// text starts halfway through it. Never construct the word from a
/// dictionary, the other edition or a guess about missing letters.
fn ReflowPage::word_at(self : ReflowPage, center : Int32) -> (String, String)? {
  let s = self.text
  if !lower_at(s, center - 1) || !lower_at(s, center) {
    return None
  }
  let mut i = center
  let mut j = center
  while i > center - 32 && lower_at(s, i - 1) {
    i -= 1
  }
  while j < center + 32 && lower_at(s, j) {
    j += 1
  }
  if j - i < 6 || j - i > 32 || !isolated(s, i - 1) || !isolated(s, j) {
    return None
  }
  let a = self.raw_at[i]
  let b = self.raw_at[j - 1] + 1
  if b - a > 34 {
    return None
  }
  let literal = self.page.raw[a:b].to_owned()
  let word = s[i:j].to_owned()
  if literal == word {
    return Some((word, word))
  }
  for k in 1..<literal.length() {
    if line_dash(literal, k) &&
      literal[:k].to_owned() + literal[k + 2:].to_owned() == word {
      return Some(
        (word, literal[:k + 1].to_owned() + "↵" + literal[k + 2:].to_owned()),
      )
    }
  }
  None
}

///|
/// A display aid for a previously checked candidate, never a witness.
/// Prefer a change inside the annotation, then the closest outside it.
/// The return order is always source, target.
pub fn ReflowPage::break_example(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
  start : Int32,
  end : Int32,
) -> (String, String)? {
  self.nearest_printed_break(first, last, target, start, end, 72)
}

///|
fn ReflowPage::nearest_printed_break(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
  start : Int32,
  end : Int32,
  reach : Int32,
) -> (String, String)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard target.interval(start, end) is Some((a, b)) else { return None }
  if hi - lo != b - a || self.text[lo:hi] != target.text[a:b] {
    return None
  }
  let mut distance = reach + 1
  let mut best = None
  for (page, origin) in [(self, lo), (target, a)] {
    for (offset, _) in page.breaks {
      let delta = offset - origin
      if delta >= hi - lo + reach {
        break
      }
      let gap = if delta < 0 {
        -delta
      } else if delta > hi - lo {
        delta - (hi - lo)
      } else {
        0
      }
      if gap >= distance {
        continue
      }
      guard self.word_at(lo + delta) is Some((one, old)) else { continue }
      guard target.word_at(a + delta) is Some((two, next)) else { continue }
      if one == two && old != next {
        distance = gap
        best = Some((old, next))
      }
    }
  }
  best
}
