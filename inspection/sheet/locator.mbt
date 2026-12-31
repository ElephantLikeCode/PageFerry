///|
/// One position for every UTF-16 unit in the comparable string. Collapsing
/// whitespace must never double as permission to join a printed compound.
priv struct IndexedPaper {
  ink : String
  original : Array[Int32]
}

///|
fn index_paper(page : String) -> IndexedPaper? {
  let b = StringBuilder()
  let original = []
  let mut at_space = true
  let mut i = 0
  while i < page.length() {
    let n = page[i].to_int()
    if spaces(n) {
      if !at_space {
        original.push(i)
        b.write_char(' ')
      }
      at_space = true
      i += 1
      continue
    }
    if n
      is (0..<=31
      | 0x7f..<=0x9f
      | 0xad
      | 0x61c
      | 0x200b..<=0x200f
      | 0x202a..<=0x202e
      | 0x2060..<=0x206f
      | 0xfeff
      | 0xfffd
      | 0xdc00..<=0xdfff) {
      return None
    }
    let start = i
    original.push(i)
    i += 1
    if n is (0xd800..<=0xdbff) {
      if i == page.length() || !(page[i].to_int() is (0xdc00..<=0xdfff)) {
        return None
      }
      original.push(i)
      i += 1
    }
    b.write_view(page[start:i])
    at_space = false
  }
  original.push(i)
  Some({ ink: b.to_string(), original, })
}

///|
fn ordinary_letter(code : Int32) -> Bool {
  letter(code) ||
  code is (48..<=57 | 0xc0..<=0x2af | 0x300..<=0x36f | 0x370..<=0x52f)
}

///|
fn in_word(s : String, i : Int32) -> Bool {
  i > 0 &&
  i < s.length() &&
  ordinary_letter(s[i - 1].to_int()) &&
  ordinary_letter(s[i].to_int())
}

///|
/// Return one literal edit next to a known quotation, for drawing only.
/// Positions are half-open UTF-16 ranges in the original page. A repeated
/// passage, an inferred hyphen or a truncated change gets no marker.
/// Pass the margins and the marked string without HTML or highlighting.
pub fn locate_edit(
  page : String,
  start : Int32,
  end : Int32,
  lead : String,
  marked : String,
  tail : String,
  region : Region,
) -> (Int32, Int32)? {
  if start < 0 ||
    end <= start ||
    end > page.length() ||
    region is Selected ||
    page.length() > 80000 ||
    marked.length() == 0 ||
    marked.length() > 220 ||
    lead.length() > 650 ||
    tail.length() > 650 ||
    marked.find("…") is Some(_) {
    return None
  }
  for i in [start, end] {
    if i < page.length() && page[i].to_int() is (0xdc00..<=0xdfff) {
      return None
    }
  }
  let left = if lead.has_prefix("…") { lead[1:].to_owned() } else { lead }
  let right = if tail.has_suffix("…") {
    tail[:tail.length() - 1].to_owned()
  } else {
    tail
  }
  let needle = left + marked + right
  let mut lo = left.length()
  let mut hi = lo + marked.length()
  while lo < hi && spaces(needle[lo].to_int()) {
    lo += 1
  }
  while hi > lo && spaces(needle[hi - 1].to_int()) {
    hi -= 1
  }
  if hi <= lo {
    return None
  }
  guard index_paper(needle) is Some(query) else { return None }
  guard index_paper(page) is Some(doc) else { return None }
  let key = query.ink.trim().to_owned()
  if key.length() < 12 || key.length() > 1024 {
    return None
  }
  let mut lower = -1
  let mut upper = -1
  for k, offset in query.original {
    if offset == lo {
      lower = k
    }
    if offset == hi {
      upper = k
    }
  }
  if lower < 0 ||
    upper <= lower ||
    upper > key.length() ||
    key.length() - (upper - lower) < 10 {
    return None
  }
  guard doc.ink.find(key[:]) is Some(i) else { return None }
  let next = i + (if doc.ink[i].to_int() is (0xd800..<=0xdbff) { 2 } else { 1 })
  if doc.ink[next:].find(key[:]) is Some(_) ||
    in_word(doc.ink, i + lower) ||
    in_word(doc.ink, i + upper) {
    return None
  }
  let a = doc.original[i + lower]
  let b = doc.original[i + upper - 1] + 1
  let span_start = doc.original[i]
  let span_end = doc.original[i + key.length() - 1] + 1
  match region {
    Before if span_end <= start && start - span_start <= 2800 => Some((a, b))
    After if span_start >= end && span_end - end <= 2800 => Some((a, b))
    _ => None
  }
}
