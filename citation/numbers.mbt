///|
/// The interval is half-open in UTF-16 code units, like PageFerry's Span and
/// the text nodes in a browser. Do not turn the spelling into a floating
/// point value: leading zeros, minus signs, grouping and units matter.
#derive(Eq, ToJson)
pub(all) struct NumberToken {
  start : Int32
  end : Int32
  text : String
}

///|
#derive(Eq, ToJson)
pub(all) struct NumberEdit {
  before : NumberToken
  after : NumberToken
}

///|
/// Decimal digit sets (Unicode Nd) come in blocks of ten. Listing their
/// zeros keeps recognition independent of the host regex engine. Exclude
/// general numeric characters such as superscripts, fractions and circled
/// list labels. The Latin digits use the fast path below.
let decimal_zeros : FixedArray[Int32] = [
  0x660, 0x6F0, 0x7C0, 0x966, 0x9E6, 0xA66, 0xAE6, 0xB66, 0xBE6, 0xC66, 0xCE6, 0xD66,
  0xDE6, 0xE50, 0xED0, 0xF20, 0x1040, 0x1090, 0x17E0, 0x1810, 0x1946, 0x19D0, 0x1A80,
  0x1A90, 0x1B50, 0x1BB0, 0x1C40, 0x1C50, 0xA620, 0xA8D0, 0xA900, 0xA9D0, 0xA9F0,
  0xAA50, 0xABF0, 0xFF10, 0x104A0, 0x10D30, 0x10D40, 0x11066, 0x110F0, 0x11136, 0x111D0,
  0x112F0, 0x11450, 0x114D0, 0x11650, 0x116C0, 0x116D0, 0x116DA, 0x11730, 0x118E0,
  0x11950, 0x11BF0, 0x11C50, 0x11D50, 0x11DA0, 0x11DE0, 0x11F50, 0x16130, 0x16A60,
  0x16AC0, 0x16B50, 0x16D70, 0x1CCF0, 0x1D7CE, 0x1D7D8, 0x1D7E2, 0x1D7EC, 0x1D7F6,
  0x1E140, 0x1E2F0, 0x1E4F0, 0x1E5F1, 0x1E950, 0x1FBF0,
]

///|
fn decimal(c : Char) -> Bool {
  let u = c.to_int()
  if u < 0x660 {
    return u >= 48 && u <= 57
  }
  let mut lo = 0
  let mut hi = decimal_zeros.length()
  while lo < hi {
    let mid = (lo + hi) / 2
    if decimal_zeros[mid] <= u {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  lo > 0 && u - decimal_zeros[lo - 1] < 10
}

///|
/// Return the next digit boundary, or the original position for a non-digit.
fn advance_digit(s : String, pos : Int32) -> Int32 {
  guard pos >= 0 && pos < s.length() else { return pos }
  let u = s[pos].to_int()
  if u < 0x660 {
    return if u >= 48 && u <= 57 { pos + 1 } else { pos }
  }
  match s.get_char(pos) {
    Some(c) if decimal(c) => pos + c.utf16_len()
    _ => pos
  }
}

///|
fn next_token(s : String, offset : Int32) -> NumberToken? {
  let mut start = offset
  while start < s.length() {
    let sign = s[start].to_int() is (43 | 45 | 0x2212)
    let first = if sign { start + 1 } else { start }
    let mut pos = advance_digit(s, first)
    if pos == first {
      start += 1
      continue
    }
    while pos < s.length() {
      let sep = s[pos].to_int() is (44 | 46 | 0xFF0E)
      let j = if sep { pos + 1 } else { pos }
      let k = advance_digit(s, j)
      if k == j {
        break
      }
      pos = k
    }
    if pos < s.length() && s[pos].to_int() is (37 | 0xFF05 | 0x2030) {
      pos += 1
    }
    return Some({ start, end: pos, text: s[start:pos].to_owned(), })
  }
  None
}

///|
/// Expand an edited run of digits inside a single visible text segment.
/// Never cross an annotation boundary, or expand arbitrary prose.
pub fn number_cover(s : String, start : Int32, end : Int32) -> NumberToken? {
  guard start >= 0 && start < end && end <= s.length() && end - start <= 32 else {
    return None
  }
  let mut at = start
  while at < end {
    let k = advance_digit(s, at)
    if k == at || k > end {
      return None
    }
    at = k
  }
  let mut cursor = 0
  while cursor <= start {
    guard next_token(s, cursor) is Some(t) else { return None }
    if t.start > start {
      return None
    }
    if t.end >= end {
      return if t.end - t.start <= 32 { Some(t) } else { None }
    }
    cursor = t.end
  }
  None
}

///|
/// Recognise exactly one numeric token substitution in an otherwise
/// identical pair of excerpts. An offset is a highlighting hint and never
/// permission to accept a proposed annotation. Identifiers can also match.
pub fn number_edit(a : String, b : String) -> NumberEdit? {
  guard a.length() > 0 &&
    b.length() > 0 &&
    a != b &&
    a.length() <= 850 &&
    b.length() <= 850 &&
    !a.has_suffix("…") &&
    !b.has_suffix("…") else {
    return None
  }
  let mut cursor = 0
  let mut count = 0
  let mut result : NumberEdit? = None
  while next_token(a, cursor) is Some(old) {
    count += 1
    if count > 32 {
      return None
    }
    if result is None {
      guard next_token(b, cursor) is Some(now) else { return None }
      if old.start != now.start || a[cursor:old.start] != b[cursor:now.start] {
        return None
      }
      if old.text != now.text {
        if old.text.length() > 24 ||
          now.text.length() > 24 ||
          a[old.end:] != b[now.end:] {
          return None
        }
        result = Some({ before: old, after: now, })
      }
    }
    cursor = old.end
  }
  result
}
