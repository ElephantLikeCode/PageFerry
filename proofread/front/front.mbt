///|
/// A single horizontal line. A PDF adapter must check the character grid, the
/// reading order and the page frame before declaring a line usable. Coordinates
/// are in upright page points, measured from the lower left corner.
#derive(FromJson, Debug)
pub(all) struct Row {
  first : Int32
  left : Double
  base : Double
  size : Double
  right : Double
  clean : Bool
}

///|
/// UTF-16 offsets address the first sheet's original, unjoined text. Supplying
/// a heading or identifying an article never authorises an annotation by itself.
/// The adapter supplies three independently measured footer lines, on sheets 1–3.
#derive(FromJson)
pub(all) struct Cover {
  raw : String
  rows : Array[Row]
  foot : Array[String]
  start : Int32
  end : Int32
}

///|
/// Summary of a successful comparison. This is an extra location check,
/// not a judgement about the author's conclusions or the reader's intent.
#derive(Debug, Eq)
pub struct Context {
  before : Int32
  after : Int32
}

///|
priv struct Passage {
  stamp : String
  title : String
  printed_title : String
  heading : String
  left : String
  quote : String
  right : String
}

///|
fn space(x : Int32) -> Bool {
  x is (9 | 10 | 13 | 32 | 0xa0 | 0x2009 | 0x202f | 0x3000)
}

///|
/// Keep word boundaries, punctuation, printed hyphens and case. Disallow
/// ill-defined control characters rather than making them disappear.
fn folded(s : StringView, trim : Bool) -> String? {
  let b = StringBuilder()
  let mut pending = false
  let mut seen = false
  for c in s {
    let x = c.to_int()
    if space(x) {
      pending = seen || !trim
    } else {
      if x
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
        return None
      }
      if pending {
        b.write_char(' ')
        pending = false
      }
      b.write_char(c)
      seen = true
    }
  }
  if pending && !trim {
    b.write_char(' ')
  }
  Some(b.to_string())
}

///|
fn number(s : StringView, min : Int32, max : Int32) -> Int32? {
  if s.length() < min || s.length() > max || s[0].to_int() == 48 {
    return None
  }
  let mut v = 0
  for i in 0..<s.length() {
    let digit = s[i].to_int() - 48
    if digit < 0 || digit > 9 {
      return None
    }
    v = 10 * v + digit
  }
  Some(v)
}

///|
/// Binding to a deliberately narrow printed identifier. Do not strip
/// trailing numbers from arbitrary DOIs or treat them as version tags.
fn edition(tag : String) -> (Int32, Int32)? {
  let prefix = "https://doi.org/10.7554/eLife."
  if !tag.has_prefix(prefix[:]) || tag.length() > 52 {
    return None
  }
  guard tag[prefix.length():].split_once(".") is Some((a, b)) else {
    return None
  }
  guard number(a, 4, 7) is Some(article) else { return None }
  guard number(b, 1, 2) is Some(version) else { return None }
  Some((article, version))
}

///|
fn matching_record(p : String, q : String) -> Bool {
  if p == q {
    // A stable, unversioned stamp is acceptable only as one of several
    // independent checks. Require a full DOI form, never a partial match.
    let prefix = "https://doi.org/10."
    if !p.has_prefix(prefix[:]) || p.length() > 148 {
      return false
    }
    guard p[prefix.length():].split_once("/") is Some((a, b)) else {
      return false
    }
    guard number(a, 4, 7) is Some(_) else { return false }
    if b.length() < 5 || b.has_prefix("/") {
      return false
    }
    for ch in b {
      if !(ch.to_int() is (45 | 46 | 47 | 48..<=57 | 65..<=90 | 95 | 97..<=122)) {
        return false
      }
    }
    return true
  }
  guard edition(p) is Some((i, u)) else { return false }
  guard edition(q) is Some((j, v)) else { return false }
  i == j && v > u
}

///|
fn Cover::limit(d : Cover, i : Int32) -> Int32 {
  if i + 1 == d.rows.length() {
    d.raw.length()
  } else {
    d.rows[i + 1].first
  }
}

///|
fn Cover::words(d : Cover, from : Int32, through : Int32) -> String? {
  let lo = d.rows[from].first
  let hi = d.limit(through)
  folded(d.raw[lo:hi], true)
}

///|
fn starts_upper(s : String) -> Bool {
  s.length() > 0 && s[0].to_int() is (65..<=90 | 0xc0..<=0x17f)
}

///|
fn valid_line(r : Row) -> Bool {
  r.clean &&
  r.left >= 0.0 &&
  r.left < 2000.0 &&
  r.right > r.left &&
  r.right < 2000.0 &&
  r.base >= 0.0 &&
  r.base < 2000.0 &&
  r.size >= 4.0 &&
  r.size <= 80.0
}

///|
fn sensible_title(s : String) -> Bool {
  if s.length() < 24 || s.length() > 440 {
    return false
  }
  let mut letters = 0
  for ch in s {
    if ch.to_int() is (65..<=90 | 97..<=122 | 0xc0..<=0x2af | 0x3400..<=0x9fff) {
      letters += 1
    }
  }
  letters >= 16
}

///|
/// A new editor's box can precede the abstract. Use the actual title
/// and the abstract's own heading, never the physical distance between them.
fn Cover::passage(d : Cover, allow_mixed~ : Bool = false) -> Passage? {
  let n = d.rows.length()
  if n < 9 ||
    n > 210 ||
    d.raw.length() > 32000 ||
    d.start < 0 ||
    d.start >= d.end ||
    d.end > d.raw.length() ||
    d.end - d.start > 360 ||
    d.end - d.start < 18 ||
    d.rows[0].first != 0 ||
    d.foot.length() != 3 ||
    (!allow_mixed && (d.foot[0] != d.foot[1] || d.foot[0] != d.foot[2])) {
    return None
  }
  let mut head = -1
  let mut heading = ""
  let mut tag = -1
  for i in 0..<n {
    let row = d.rows[i]
    let stop = d.limit(i)
    if row.first < 0 || row.first >= stop || stop > d.raw.length() {
      return None
    }
    guard d.words(i, i) is Some(s) else { return None }
    if s == "Abstract" || s == "ABSTRACT" || s == "摘要" {
      if head >= 0 {
        return None
      }
      head = i
      heading = s
    }
    if i <= 3 && s.has_suffix(d.foot[0][:]) && row.base <= 98.0 {
      if tag >= 0 || !valid_line(row) {
        return None
      }
      tag = i
    }
  }
  if tag < 0 || head < tag + 3 || head >= 65 || head + 4 >= n {
    return None
  }
  let h = d.rows[head]
  let body = d.rows[head + 1]
  if !valid_line(h) ||
    !valid_line(body) ||
    h.size < 1.22 * body.size ||
    h.size > 2.30 * body.size ||
    body.size < 6.0 ||
    body.size > 22.0 ||
    h.base - body.base < body.size ||
    h.base - body.base > 4.8 * body.size {
    return None
  }
  let mut first = -1
  let mut last = -1
  for i in (tag + 1)..<head {
    let r = d.rows[i]
    if r.size >= h.size * 1.13 {
      if !valid_line(r) ||
        (r.left - h.left).abs() > h.size ||
        r.base <= h.base ||
        r.size > 2.2 * h.size {
        return None
      }
      if first < 0 {
        first = i
      } else {
        let prev = d.rows[last]
        if last + 1 != i ||
          prev.base - r.base < r.size * 0.8 ||
          prev.base - r.base > r.size * 2.0 ||
          (prev.size - r.size).abs() > 0.06 * r.size {
          return None
        }
      }
      last = i
    }
  }
  if first < 0 || last - first >= 9 || last + 1 >= head {
    return None
  }
  guard d.words(first, last) is Some(printed_title) else { return None }
  guard d.reading(d.rows[first].first, d.limit(last), true) is Some(title) else {
    return None
  }
  if !sensible_title(title) {
    return None
  }
  let mut end = head
  for i in (head + 1)..<n {
    let r = d.rows[i]
    let prev = d.rows[i - 1]
    if !valid_line(r) ||
      (r.size - body.size).abs() > 0.14 * body.size ||
      (r.left - h.left).abs() > 0.85 * body.size ||
      r.right - r.left < 3.0 * body.size ||
      (
        i > head + 1 &&
        (
          prev.base - r.base < body.size ||
          prev.base - r.base > 1.84 * body.size
        )
      ) {
      break
    }
    end = i
  }
  if end - head < 3 || d.start <= body.first || d.end >= d.limit(end) {
    return None
  }
  if space(d.raw[d.start].to_int()) || space(d.raw[d.end - 1].to_int()) {
    return None
  }
  guard d.reading(body.first, d.start, false) is Some(left) else { return None }
  guard d.reading(d.start, d.end, false) is Some(quote) else { return None }
  guard d.reading(d.end, d.limit(end), false) is Some(right) else {
    return None
  }
  if !starts_upper(left) || quote.length() < 18 {
    return None
  }
  Some({ stamp: d.foot[0], title, printed_title, heading, left, quote, right, })
}

///|
/// Count non-space characters independently on the two sides. The words
/// up to the nearest sentence boundary must agree even beyond the window.
/// A full stop inside a decimal does not end a sentence.
fn compare_side(s : String, t : String, before : Bool) -> Int32? {
  let mut digits = 0
  let mut alpha = 0
  let mut boundary = false
  let n = s.length().min(t.length()).min(560)
  for j in 0..<n {
    let a = if before { s.length() - j - 1 } else { j }
    let b = if before { t.length() - j - 1 } else { j }
    let x = s[a].to_int()
    if x != t[b].to_int() {
      return None
    }
    if x != 32 {
      digits += 1
    }
    if x is (65..<=90 | 97..<=122 | 0xc0..<=0x2af | 0x3400..<=0x9fff) {
      alpha += 1
    }
    if x is (46 | 33 | 63 | 0x3002 | 0xff01 | 0xff1f) &&
      a + 1 < s.length() &&
      b + 1 < t.length() &&
      s[a + 1].to_int() == 32 &&
      t[b + 1].to_int() == 32 {
      boundary = true
    }
    if boundary && digits >= 64 && alpha >= 40 {
      return Some(digits)
    }
  }
  if digits >= 64 && alpha >= 40 && s == t && s.length() <= 560 {
    Some(digits)
  } else {
    None
  }
}

///|
/// Compare two checked front sheets. The caller must also verify uniqueness,
/// section conflicts, anchor ownership, annotation geometry and exportability.
pub fn check(a : Cover, b : Cover) -> Context? {
  guard a.passage() is Some(x) else { return None }
  guard b.passage() is Some(y) else { return None }
  if x.title != y.title ||
    x.heading != y.heading ||
    x.quote != y.quote ||
    !matching_record(x.stamp, y.stamp) {
    return None
  }
  guard compare_side(x.left, y.left, true) is Some(before) else { return None }
  guard compare_side(x.right, y.right, false) is Some(after) else {
    return None
  }
  Some({ before, after, })
}

///|
/// Positive evidence of a local change, independently of how a candidate was
/// found. It is possible to lack proof for automatic placement and also have
/// no explicit contradiction. Absence of a warning does not mean approval.
#derive(Debug, Eq)
pub(all) enum Caution {
  Record
  Title
  Nearby
  Repeated
}

///|
fn changed_near(s : String, t : String, before : Bool) -> Bool {
  let mut count = 0
  for i in 0..<s.length().min(t.length()).min(180) {
    let a = if before { s.length() - i - 1 } else { i }
    let b = if before { t.length() - i - 1 } else { i }
    if s[a] != t[b] {
      return true
    }
    if s[a].to_int() != 32 {
      count += 1
      if count == 64 {
        break
      }
    }
  }
  false
}

///|
/// Inspect an existing automatic placement. Mixed printed identifiers and
/// a new duplicate of the selected words are vetoes even if the second
/// location falls outside the abstract. Do not infer an error from missing
/// measurements or short context alone.
pub fn caution(a : Cover, b : Cover, new_copy~ : Bool = false) -> Caution? {
  guard a.passage(allow_mixed=true) is Some(x) else { return None }
  if b.foot.length() == 3 &&
    (
      a.foot.any(fn(f) { f != x.stamp }) ||
      b.foot.any(fn(f) { f != b.foot[0] }) ||
      !matching_record(x.stamp, b.foot[0])
    ) {
    return Some(Record)
  }
  if new_copy {
    return Some(Repeated)
  }
  guard b.passage() is Some(y) else { return None }
  if x.title != y.title {
    return Some(Title)
  }
  if x.heading != y.heading ||
    x.quote != y.quote ||
    changed_near(x.left, y.left, true) ||
    changed_near(x.right, y.right, false) {
    return Some(Nearby)
  }
  None
}
