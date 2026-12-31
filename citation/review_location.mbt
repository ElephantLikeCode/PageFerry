///|
/// Views of the *whole* highlighted word for finding a place to inspect.
/// Keep distinct representations of a literal and a hanging hyphen. A
/// change to the next word, including punctuation, is never discarded.
fn ReflowPage::review_forms(
  self : ReflowPage,
  first : Int32,
  last : Int32,
) -> Array[String] {
  let p = self.page
  if last - first < 6 || last - first > 49 || !p.contains(first, last) {
    return []
  }
  guard p.selection(first, last) is Some(raw) else { return [] }
  let i = p.starts[first]
  let j = i + raw.length()
  if raw.length() > 50 ||
    !isolated(p.raw, i - 1) ||
    (i >= 2 && p.raw[i - 1] == '\n' && p.raw[i - 2].to_int() is (45 | 0x2010)) ||
    !(isolated(p.raw, j) ||
    (
      j + 1 < p.raw.length() &&
      p.raw[j] == '@' &&
      p.raw[j + 1].to_int() is (48..<=57)
    )) {
    return []
  }
  let word = expand_type(raw)
  let size = word.length()
  let mut dash = -1
  let mut wraps = false
  for k in 0..<size {
    match word[k].to_int() {
      65..<=90 | 97..<=122 => ()
      45 | 0x2010 if k >= 2 && k + 2 < size && dash < 0 => dash = k
      10 if dash >= 0 && k == dash + 1 && k + 2 < size => wraps = true
      _ => return []
    }
  }
  if p.line_at(last - 1) - p.line_at(first) != (if wraps { 1 } else { 0 }) {
    return []
  }
  if dash < 0 {
    return [word]
  }
  let lead = word[:dash + 1].to_owned()
  let tail = word[dash + (if wraps { 2 } else { 1 }):].to_owned()
  let hanging = if lower_at(word, dash - 1) && lower_at(tail, 0) {
    word[:dash].to_owned() + tail
  } else {
    lead + " " + tail
  }
  let literal = lead + tail
  [literal, hanging]
}

///|
/// Return a page number and half-open offsets in the *reading* view, never
/// a PDF rectangle. The joint passage may be unique even when either side
/// recurs, e.g. a list of references with identical conference names.
/// Count all candidate spellings across both books before picking a page.
/// Shorter windows cannot rescue an edited neighbour. Only a repeated
/// passage warrants extending the comparison. For manual review only.
pub fn ReflowPage::review_location(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : SpellingBook,
) -> (Int32, Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  let forms = self.review_forms(first, last)
  if !forms.contains(self.text[lo:hi].to_owned()) {
    return None
  }
  for width in [36, 48, 64] {
    guard self.frame(lo, hi, width) is Some(frame) else { return None }
    if !clean_prose(frame) {
      return None
    }
    let left = self.text[lo - width:lo].to_owned()
    let right = self.text[hi:hi + width].to_owned()
    if left == right {
      return None
    }
    let mut n = 0
    let mut m = 0
    let mut seen = ""
    for form in forms {
      let key = left + form + right
      match self.book.folded.classify(key) {
        Unique => n += 1
        Repeated => n += 2
        Unverified => return None
        Absent => ()
      }
      match other.folded.classify(key) {
        Unique => {
          m += 1
          seen = key
        }
        Repeated => m += 2
        Unverified => return None
        Absent => ()
      }
    }
    if n == 0 || m == 0 {
      return None
    }
    if n != 1 || m != 1 {
      continue
    }
    if other.credit < other.units {
      return None
    }
    other.credit -= other.units
    for page, text in other.folded.pages {
      if text.find(seen[:]) is Some(at) {
        return Some((page, at + width, at + seen.length() - width))
      }
    }
    return None
  }
  None
}

///|
/// Convert a review location into a verified interval. Both ends have to
/// survive the projection. Do not cut a ligature, accept a suffix after
/// a line break or continue past a punctuation mark.
pub fn ReflowPage::review_interval(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
) -> (Int32, Int32)? {
  if lo < 0 || hi > self.raw_at.length() || lo >= hi || hi - lo > 50 {
    return None
  }
  let p = self.page
  guard p.glyph_at(self.raw_at[lo]) is Some(first) else { return None }
  guard p.glyph_at(self.raw_at[hi - 1]) is Some(end_glyph) else { return None }
  let mut last = end_glyph + 1
  while last < p.text.length() && p.starts[last] == p.starts[end_glyph] {
    last += 1
  }
  if self.interval(first, last) != Some((lo, hi)) ||
    !self.review_forms(first, last).contains(self.text[lo:hi].to_owned()) {
    return None
  }
  Some((first, last))
}
