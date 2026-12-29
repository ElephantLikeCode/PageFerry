///|
/// Half-open offsets in the original page string, in UTF-16 code units.
/// This is intentionally distinct from @ferry.Span in searchable text.
#derive(Eq, ToJson)
pub(all) struct Range {
  page : Int32
  start : Int32
  end : Int32
}

///|
#derive(Eq)
pub(all) enum InputError {
  NoPages
  InvalidPage
  EmptySelection
  InvalidBoundary
  MissingSource
  AmbiguousSource
  LimitExceeded
}

///|
/// Immutable from the consumer's point of view. Keep a separate projection
/// for raw strings: a caller can slice the original input after a search.
struct Document {
  book : @ferry.Book
  raw : Array[String]
  offsets : Array[Array[Int32]]
}

///|
/// Retain Unicode spelling, punctuation and case. Drop whitespace for
/// retrieval only. A printed line starts with its first searchable unit.
/// CRLF, multiple blank lines and padding must not duplicate line starts.
fn project(raw : String) -> (@ferry.Page, Array[Int32]) {
  let text = StringBuilder()
  let offsets = []
  let lines = []
  let mut opening = true
  let mut pos = 0
  for c in raw {
    if c.is_whitespace() {
      if c is ('\r' | '\n' | '\u{85}' | '\u{2028}' | '\u{2029}') {
        opening = true
      }
    } else {
      if opening {
        lines.push(offsets.length())
      }
      opening = false
      text.write_char(c)
      offsets.push(pos)
      if c.utf16_len() == 2 {
        offsets.push(pos + 1)
      }
    }
    pos += c.utf16_len()
  }
  ({ text: text.to_string(), lines, }, offsets)
}

///|
/// Prepare once, then inspect several selections. Limits apply to raw
/// UTF-16 units, including whitespace, before constructing any index.
pub fn Document::new(pages : Array[String]) -> Result[Document, InputError] {
  if pages.is_empty() {
    return Err(NoPages)
  }
  if pages.length() > 1700 {
    return Err(LimitExceeded)
  }
  let mut budget = 4000000
  for page in pages {
    if page.length() > budget {
      return Err(LimitExceeded)
    }
    budget -= page.length()
  }
  let normalized = []
  let offsets = []
  for page in pages {
    let (sheet, index) = project(page)
    normalized.push(sheet)
    offsets.push(index)
  }
  Ok({ book: { pages: normalized, }, raw: pages.copy(), offsets, })
}

///|
fn scalar_edge(s : String, i : Int32) -> Bool {
  i >= 0 &&
  i <= s.length() &&
  (
    i == 0 ||
    i == s.length() ||
    !(s[i].to_int() is (0xDC00..<=0xDFFF) &&
    s[i - 1].to_int() is (0xD800..<=0xDBFF))
  )
}

///|
/// Look up a literal selection on its original page. Prefix and suffix are
/// immediate raw text anchors, not regular expressions. Reject a tie even
/// if one occurrence is near the beginning of the document.
pub fn Document::select(
  self : Document,
  exact : String,
  prefix~ : String = "",
  suffix~ : String = "",
  page? : Int32,
) -> Result[Range, InputError] {
  if exact == "" || exact.trim().is_empty() {
    return Err(EmptySelection)
  }
  if exact.length() > 1600 || prefix.length() > 1600 || suffix.length() > 1600 {
    return Err(LimitExceeded)
  }
  if exact.trim().length() != exact.length() {
    return Err(InvalidBoundary)
  }
  if page is Some(n) && (n < 0 || n >= self.raw.length()) {
    return Err(InvalidPage)
  }
  let needle = prefix + exact + suffix
  let mut answer : Range? = None
  for i, s in self.raw {
    if page is Some(n) && i != n {
      continue
    }
    guard s.find(needle[:]) is Some(p) else { continue }
    if answer is Some(_) || s[p + 1:].find(needle[:]) is Some(_) {
      return Err(AmbiguousSource)
    }
    let start = p + prefix.length()
    let end = start + exact.length()
    if !scalar_edge(s, start) || !scalar_edge(s, end) {
      return Err(InvalidBoundary)
    }
    answer = Some({ page: i, start, end, })
  }
  match answer {
    None => Err(MissingSource)
    Some(x) => Ok(x)
  }
}

///|
fn Document::to_search(
  self : Document,
  r : Range,
) -> Result[@ferry.Span, InputError] {
  if r.page < 0 || r.page >= self.raw.length() {
    return Err(InvalidPage)
  }
  let s = self.raw[r.page]
  if r.start < 0 ||
    r.end < r.start ||
    r.end > s.length() ||
    !scalar_edge(s, r.start) ||
    !scalar_edge(s, r.end) {
    return Err(InvalidBoundary)
  }
  if r.start == r.end {
    return Err(EmptySelection)
  }
  if r.end - r.start > 1600 {
    return Err(LimitExceeded)
  }
  let map = self.offsets[r.page]
  guard map.binary_search(r.start) is Ok(lo) else {
    return Err(InvalidBoundary)
  }
  guard map.binary_search(r.end - 1) is Ok(hi) else {
    return Err(InvalidBoundary)
  }
  Ok({ page: r.page, start: lo, end: hi + 1, })
}

///|
/// A candidate ending inside a surrogate pair is unusable. Do not round
/// its edges and accidentally include an extra glyph.
fn Document::to_raw(self : Document, s : @ferry.Span) -> Range? {
  if !self.book.valid(s) {
    return None
  }
  let map = self.offsets[s.page]
  let start = map[s.start]
  let end = map[s.end - 1] + 1
  let raw = self.raw[s.page]
  if !scalar_edge(raw, start) || !scalar_edge(raw, end) {
    return None
  }
  Some({ page: s.page, start, end, })
}

///|
/// Extract original spelling and spacing using a returned range. This
/// function does not silently clip a bad offset to a valid boundary.
pub fn Document::slice(self : Document, r : Range) -> String? {
  if r.page < 0 || r.page >= self.raw.length() || r.end <= r.start {
    return None
  }
  let s = self.raw[r.page]
  if !scalar_edge(s, r.start) || !scalar_edge(s, r.end) {
    return None
  }
  Some(s[r.start:r.end].to_owned())
}
