///|
/// A *suggestion* on one physical page, never permission to write a PDF.
/// Half-open UTF-16 offsets index the caller's untouched page. The matched
/// text may include printed dashes, line endings and indentation.
#derive(Eq, Debug)
pub struct PrintedHit {
  start : Int32
  end : Int32
  joined : Bool
  unknown_letter : Bool
}

///|
/// Literal and joined readings are merged in reading order. At most the
/// first 80 distinct positions are kept. This makes the cap observable.
#derive(Eq, Debug)
pub struct PageHits {
  hits : Array[PrintedHit]
  truncated : Bool
}

///|
/// Invalid inputs are distinguishable from a well-formed search with no hit.
#derive(Eq, Debug)
pub(all) enum SearchError {
  PageTooLong
  TooManyBreaks
  BadQuoteLength
  BadLimit
  UnsafeText
}

///|
priv struct PageProjection {
  text : String
  origin : Array[Int32]
  dashes : Array[Int32]
}

///|
/// Keep just one space for a run of ordinary whitespace. Keep a potential
/// printed dash too, but remove its line gap. Record which dashes may
/// optionally be read as breaks. A blank line is a paragraph boundary.
fn project_lines(s : String) -> PageProjection {
  let origin = []
  let dashes = []
  let text = StringBuilder()
  let mut gap = -1
  let mut lines = 0
  let mut pos = 0
  for ch in s {
    let i = pos
    let c = ch.to_int()
    let width = if c > 0xffff { 2 } else { 1 }
    pos += width
    if c is (9 | 10 | 13 | 32 | 160 | 0x2009 | 0x202f) {
      if gap < 0 {
        gap = i
      }
      if c == 13 || (c == 10 && (i == 0 || s[i - 1].to_int() != 13)) {
        lines += 1
      }
      continue
    }
    if gap >= 0 && !origin.is_empty() {
      if lines == 1 &&
        gap >= 3 &&
        s[gap - 1].to_int() is (45 | 0x2010) &&
        lowercase(s, gap - 3) &&
        lowercase(s, gap - 2) &&
        lowercase(s, i) &&
        lowercase(s, i + 1) {
        dashes.push(origin.length() - 1)
      } else {
        text.write_char(' ')
        origin.push(gap)
      }
    }
    gap = -1
    lines = 0
    text.write_char(ch)
    for u in 0..<width {
      origin.push(i + u)
    }
  }
  { text: text.to_string(), origin, dashes, }
}

///|
fn PageProjection::joined_query(self : PageProjection) -> String {
  let out = StringBuilder()
  let mut start = 0
  for index in self.dashes {
    out.write_string(self.text[start:index].to_owned())
    start = index + 1
  }
  out.write_string(self.text[start:].to_owned())
  out.to_string()
}

///|
fn can_read(s : String, query : Bool) -> Bool {
  let mut damaged = false
  for i in 0..<s.length() {
    let c = s[i].to_int()
    if c is (0x202a..<=0x202e | 0x2066..<=0x2069) ||
      (c < 32 && !(c is (9 | 10 | 13))) ||
      c == 127 {
      return false
    }
    if c == 0xfffd && query {
      if damaged || s.length() < 32 || i < 8 || i + 9 > s.length() {
        return false
      }
      damaged = true
    }
  }
  true
}

///|
/// Search an extracted page for an old excerpt without requiring layout
/// arrays. The caller supplies ordinary text with real line endings. We
/// compare two readings (all suspected dashes kept, all joined). We do not
/// test arbitrary subsets or choose between repeated locations. The caller
/// must check each suggestion against the page and the note.
pub fn find_on_page(
  page : String,
  quote : String,
  limit~ : Int32 = 20,
) -> Result[PageHits, SearchError] {
  if limit < 1 || limit > 80 {
    return Err(BadLimit)
  }
  if page.length() > 240000 {
    return Err(PageTooLong)
  }
  if quote.length() < 8 || quote.length() > 4096 {
    return Err(BadQuoteLength)
  }
  if !can_read(page, false) || !can_read(quote, false) {
    return Err(UnsafeText)
  }
  let q = project_lines(quote)
  if q.text.length() < 8 || q.text.length() > 440 {
    return Err(BadQuoteLength)
  }
  if !can_read(q.text, true) {
    return Err(UnsafeText)
  }
  let doc = project_lines(page)
  if doc.dashes.length() > 8192 {
    return Err(TooManyBreaks)
  }
  let hits : Array[PrintedHit] = []
  let has_cuts = !doc.dashes.is_empty() || !q.dashes.is_empty()
  for join in [false, true] {
    if join && !has_cuts {
      continue
    }
    let needle = if join { q.joined_query() } else { q.text }
    if needle.length() < 8 || !can_read(needle, true) {
      continue
    }
    let cuts : FixedArray[Int32] = if join {
      FixedArray::makei(doc.dashes.length(), fn(i) { doc.dashes[i] })
    } else {
      []
    }
    let rows = locate_printed(doc.text, cuts, needle, "", "")
    for i in 0..<(rows.length() / 5) {
      let off = i * 5
      let start = doc.origin[rows[off]]
      let end = doc.origin[rows[off + 1] - 1] + 1
      if hits.any(h => h.start == start && h.end == end) {
        continue
      }
      let flags = rows[off + 4]
      hits.push({
        start,
        end,
        joined: flags % 2 == 1 || (join && !q.dashes.is_empty()),
        unknown_letter: flags >= 2,
      })
    }
  }
  hits.sort_by((a, b) => {
    if a.start == b.start {
      a.end.compare(b.end)
    } else {
      a.start.compare(b.start)
    }
  })
  let truncated = hits.length() > limit
  if truncated {
    hits.truncate(limit)
  }
  Ok({ hits, truncated, })
}
