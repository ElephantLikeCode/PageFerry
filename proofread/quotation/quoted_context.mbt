///|
/// Adjacent prose shared with the original selection. Counts are Unicode
/// scalars excluding layout spaces, limited to the supplied neighbourhoods.
/// Neither side of a returned pair is preferred. A longer quotation might
/// identify an author quoting an older version of a paper.
#derive(Eq, Debug)
pub struct QuotedContext {
  first_before : Int32
  first_after : Int32
  second_before : Int32
  second_after : Int32
}

///|
fn roman_pair(text : String, i : Int32) -> Bool {
  i >= 0 &&
  i + 1 < text.length() &&
  text[i].to_int() is (65..<=90 | 97..<=122) &&
  text[i + 1].to_int() is (65..<=90 | 97..<=122)
}

///|
/// A visible hyphen at a single hard break remains part of the token,
/// including in acronyms. Never treat a solid word as a dashed word.
/// A space, a new paragraph or a numeric minus is not a discretionary gap.
fn kept_form(s : String) -> String {
  let buf = StringBuilder()
  let mut start = 0
  let mut i = 0
  while i < s.length() {
    if s[i].to_int() is (10 | 13) &&
      i >= 3 &&
      s[i - 1].to_int() is (45 | 0x2010) &&
      roman_pair(s, i - 3) {
      let next = if s[i] == '\r' && i + 1 < s.length() && s[i + 1] == '\n' {
        i + 2
      } else {
        i + 1
      }
      if roman_pair(s, next) {
        buf.write_string(s[start:i].to_owned())
        start = next
        i = next
        continue
      }
    }
    i += 1
  }
  buf.write_string(s[start:].to_owned())
  let out = StringBuilder()
  let mut written = false
  let mut space = false
  for c in buf.to_string() {
    if c.to_int() is (9 | 10 | 13 | 32 | 160 | 0x2009 | 0x202f | 0x3000) {
      space = written
    } else {
      if space {
        out.write_char(' ')
      }
      out.write_char(c)
      written = true
      space = false
    }
  }
  out.to_string()
}

///|
/// Limit a comparison to the printed run. Reject broken character data
/// and format controls which can disguise where a quotation starts.
fn legible(s : String, limit : Int32) -> Bool {
  if s.length() > limit || s.is_empty() {
    return false
  }
  for c in s {
    if c.to_int()
      is (0..<=8
      | 11
      | 12
      | 14..<=31
      | 127..<=159
      | 0x061c
      | 0x200b..<=0x200f
      | 0x202a..<=0x202e
      | 0x2060..<=0x2069
      | 0xd800..<=0xdfff
      | 0xfeff
      | 0xfffd) {
      return false
    }
  }
  true
}

///|
/// Match both destinations in a single outward scan of the source.
/// Keep punctuation in the length but require prose on every side.
fn side_by_side(
  source : String,
  first : String,
  second : String,
  back : Bool,
) -> (Int32, Int32)? {
  let collect = fn(s : String) {
    let out = []
    for c in s {
      if !(c.to_int() is (9 | 10 | 13 | 32 | 160 | 0x2009 | 0x202f | 0x3000)) {
        out.push(c.to_int())
      }
    }
    out
  }
  let l = collect(source)
  let a = collect(first)
  let b = collect(second)
  let at = fn(chars : Array[Int32], i : Int32) {
    if i >= chars.length() {
      -1
    } else if back {
      chars[chars.length() - 1 - i]
    } else {
      chars[i]
    }
  }
  let mut x = 0
  let mut y = 0
  let mut letters = 0
  for i in 0..<l.length() {
    let c = at(l, i)
    if x == i && at(a, i) == c {
      x += 1
    }
    if y == i && at(b, i) == c {
      y += 1
    }
    if x <= i || y <= i {
      if letters < 12 {
        return None
      }
      if x <= i && y <= i {
        break
      }
    } else if c
      is (65..<=90
      | 97..<=122
      | 0xc0..<=0x2af
      | 0x370..<=0x52f
      | 0x3040..<=0x30ff
      | 0x3400..<=0x9fff
      | 0xac00..<=0xd7a3) {
      letters += 1
    }
  }
  if letters >= 12 {
    Some((x, y))
  } else {
    None
  }
}

///|
/// Inspect two exact spellings, one possibly quoted by the other.
/// At least one candidate must share a full 24 characters of prose
/// on both sides with the source. The other must share one such side
/// and at least 12 letters on the other side. This weaker second test
/// is useful for a neighbouring edit. It never certifies a location.
/// Compare only distinct destinations. Check the headings separately.
pub fn quoted_context(
  source : @reading.Neighbourhood,
  first : @reading.Neighbourhood,
  second : @reading.Neighbourhood,
) -> QuotedContext? {
  for n in [source, first, second] {
    if !legible(n.selected, 680) ||
      !legible(n.before, 512) ||
      !legible(n.after, 512) {
      return None
    }
  }
  let selection = kept_form(source.selected)
  if selection.is_empty() ||
    selection != kept_form(first.selected) ||
    selection != kept_form(second.selected) {
    return None
  }
  guard side_by_side(source.before, first.before, second.before, true)
    is Some((a, c)) else {
    return None
  }
  guard side_by_side(source.after, first.after, second.after, false)
    is Some((b, d)) else {
    return None
  }
  if !((a >= 24 && b >= 24 && c.max(d) >= 24) ||
    (c >= 24 && d >= 24 && a.max(b) >= 24)) {
    return None
  }
  Some({ first_before: a, first_after: b, second_before: c, second_after: d, })
}
