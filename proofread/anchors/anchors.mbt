///|
/// UTF-16 offsets into one original page before any whitespace folding.
pub(all) struct Range {
  page : Int32
  start : Int32
  end : Int32
}

///|
/// Number of non-space units in each matching flank. A witness says
/// nothing about page geometry, who wrote a passage or the note's intent.
#derive(Eq, Debug)
pub struct Witness {
  before : Int32
  after : Int32
  also_inline : Bool
}

///|
/// A separate, bounded index for weeding out repeated anchors. A query
/// never spends the main searcher's budget.
struct Book {
  pages : FixedArray[String]
  index : @citation.PassageIndex
  spelling : Map[String, (Bool, Bool)]
  units : Int32
  mut credit : Int32
}

///|
fn blank(n : Int32) -> Bool {
  n is (9 | 10 | 13 | 32 | 0xa0 | 0x2009 | 0x202f | 0x3000)
}

///|
/// This permissive key can only veto a decision. Differences between
/// "a part" and "apart", between punctuation, and between upper and
/// lower case must still survive the strict alignment below.
fn key(s : String) -> String {
  let b = StringBuilder()
  for c in s {
    let i = c.to_int()
    if !blank(i) && !(i is (45 | 0xad | 0x2010 | 0x2011 | 0x2212)) {
      b.write_char(c)
    }
  }
  b.to_string().to_lower()
}

///|
/// Supply all pages in reading order. A repeated anchor may straddle a
/// page boundary. Count that as conflicting evidence too.
pub fn Book::new(
  pages : FixedArray[String],
  budget~ : Int32 = 48000000,
) -> Book? {
  if pages.length() < 1 || pages.length() > 1200 || budget <= 0 {
    return None
  }
  let mut size = 0
  for s in pages {
    if s.length() > 3000000 - size || s.length() > budget - size {
      return None
    }
    size += s.length()
  }
  if size == 0 {
    return None
  }
  let b = StringBuilder()
  for s in pages {
    b.write_string(key(s))
  }
  Some({
    pages: pages.copy(),
    index: @citation.PassageIndex::new([b.to_string()], budget~),
    spelling: {},
    units: size,
    credit: budget - size,
  })
}

///|
/// Require a physical word boundary in both selections. A subword of
/// a code, surname, numerical interval or longer compound is ineligible.
fn boundary(s : String, i : Int32) -> Bool {
  if i < 0 || i >= s.length() {
    return true
  }
  let n = s[i].to_int()
  blank(n) ||
  n
  is (33
  | 34
  | 39
  | 40
  | 41
  | 44
  | 46
  | 58
  | 59
  | 63
  | 91
  | 93
  | 0x2018
  | 0x2019
  | 0x201c
  | 0x201d)
}

///|
fn Book::at(book : Book, pos : Range) -> (String, String)? {
  if pos.page < 0 || pos.page >= book.pages.length() {
    return None
  }
  let s = book.pages[pos.page]
  if pos.start < 0 ||
    pos.start >= pos.end ||
    pos.end > s.length() ||
    pos.end - pos.start > 50 ||
    !boundary(s, pos.start - 1) ||
    !boundary(s, pos.end) {
    return None
  }
  Some((s, s[pos.start:pos.end].to_owned()))
}

///|
/// Space runs compare equal, but deleting a space changes the text. Keep
/// punctuation and case. Deliberately stop at uncertain character codes.
fn walk(s : String, start : Int32, step : Int32) -> Array[(Int32, Int32)] {
  let mut k = start
  let out : Array[(Int32, Int32)] = []
  while k >= 0 &&
        k < s.length() &&
        (k - start).abs() < 196 &&
        out.length() < 175 {
    let n = s[k].to_int()
    if blank(n) {
      if out.is_empty() || out[out.length() - 1].0 != 32 {
        out.push((32, k))
      }
    } else if n
      is (0..<=31
      | 127..<=159
      | 0xad
      | 0x61c
      | 0x200b..<=0x200f
      | 0x2028..<=0x202e
      | 0x2060..<=0x206f
      | 0xd800..<=0xdfff
      | 0xfeff
      | 0xfffd) {
      break
    } else {
      out.push((n, k))
    }
    k += step
  }
  out
}

///|
/// Look independently in both directions. A repeated clause on either
/// side is enough to block a selection, even if the other side is unique.
fn side(
  a : String,
  b : String,
  i : Int32,
  j : Int32,
  step : Int32,
) -> (Int32, String)? {
  let x = walk(a, i, step)
  let y = walk(b, j, step)
  let mut n = 0
  let mut alpha = 0
  let mut anchor = ""
  for k in 0..<x.length().min(y.length()) {
    let (c, at) = x[k]
    if c != y[k].0 {
      break
    }
    if c == 32 {
      continue
    }
    n += 1
    if c is (65..<=90 | 97..<=122 | 0xc0..<=0x2af | 0x3400..<=0x9fff) {
      alpha += 1
    }
    if n == 64 {
      if alpha < 36 {
        return None
      }
      anchor = key(a[at.min(i):at.max(i) + 1].to_owned())
      if anchor.length() < 58 {
        return None
      }
    }
    if n == 128 {
      break
    }
  }
  if n < 64 {
    None
  } else {
    Some((n, anchor))
  }
}

///|
fn complete(s : String, token : String) -> Bool {
  let mut begin = 0
  while begin < s.length() {
    guard s[begin:].find(token[:]) is Some(offset) else { return false }
    let at = begin + offset
    if boundary(s, at - 1) && boundary(s, at + token.length()) {
      return true
    }
    begin = at + 1
  }
  false
}

///|
/// In another sentence a complete, separated spelling may refer to a
/// different construction. A line wrap between the two words counts
/// as whitespace too. This is only a veto, never a positive match.
fn separated(s : String, head : String, tail : String) -> Bool {
  let mut begin = 0
  while begin < s.length() {
    guard s[begin:].find(head[:]) is Some(offset) else { return false }
    let at = begin + offset
    let end = at + head.length()
    if boundary(s, at - 1) && end < s.length() && blank(s[end].to_int()) {
      let mut next = end + 1
      while next < s.length() && blank(s[next].to_int()) {
        next += 1
      }
      let limit = next + tail.length()
      if limit <= s.length() && s[next:limit] == tail[:] && boundary(s, limit) {
        return true
      }
    }
    begin = at + 1
  }
  false
}

///|
/// Look for actual inline evidence throughout one book, and for solid
/// spellings which could make the selected line break ambiguous.
fn Book::attest(b : Book, word : @reading.CompoundLine) -> (Bool, Bool) {
  let flat = word.head + word.tail
  if b.spelling.get(flat) is Some(value) {
    return value
  }
  if b.credit < b.units || b.spelling.length() >= 384 {
    return (false, false)
  }
  b.credit -= b.units
  let a = word.head[:word.head.length() - 1].to_owned().to_lower()
  let z = word.tail.to_lower()
  let solid = a + z
  let mut inline = false
  for s in b.pages {
    let lower = s.to_lower()
    if complete(lower, solid) || separated(lower, a, z) {
      b.spelling[flat] = (false, false)
      return (false, false)
    }
    if !inline && complete(s, flat) {
      inline = true
    }
  }
  b.spelling[flat] = (true, inline)
  (true, inline)
}

///|
/// Check an existing proposal in both books. Do not locate a winner by
/// the order of its alternatives. The selected letters and hyphen are
/// retained literally, and only one selection may have a line break.
pub fn check(old : Book, first : Range, fresh : Book, last : Range) -> Witness? {
  guard old.at(first) is Some((s, u)) else { return None }
  guard fresh.at(last) is Some((t, v)) else { return None }
  guard @reading.compound_line(u, v) is Some(word) else { return None }
  if word.head.length() + word.tail.length() < 8 {
    return None
  }
  guard side(s, t, first.start - 1, last.start - 1, -1) is Some((left, x)) else {
    return None
  }
  guard side(s, t, first.end, last.end, 1) is Some((right, y)) else {
    return None
  }
  if x == y {
    return None
  }
  for anchor in [x, y] {
    if old.index.classify(anchor) != Unique ||
      fresh.index.classify(anchor) != Unique {
      return None
    }
  }
  let (a, earlier) = old.attest(word)
  let (b, later) = fresh.attest(word)
  if !a || !b {
    return None
  }
  Some({ before: left, after: right, also_inline: earlier && later, })
}
