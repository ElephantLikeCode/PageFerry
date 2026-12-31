///|
/// Literal measurement in the sentence following a selected interval.
/// These excerpts are local evidence only. The values are text, never
/// converted between units or rounded. A caption may refer to an example.
#derive(Eq, Debug)
pub struct FollowingMeasure {
  previous : String
  revised : String
  before : String
  after : String
}

///|
fn measure_window(raw : String) -> (String, Int32)? {
  if raw.length() > 512 || raw.is_empty() {
    return None
  }
  let buf = StringBuilder()
  for c in raw {
    match c.to_int() {
      13 | 0xa0 | 0x2009 | 0x202f | 0x3000 => buf.write_char(' ')
      0..<=8
      | 11..<=12
      | 14..<=31
      | 0x202a..<=0x202e
      | 0x2066..<=0x2069
      | 0x200b..<=0x200f
      | 0xfffd => return None
      _ => buf.write_char(c)
    }
  }
  let s = @citation.printed_words(buf.to_string())
  let mut first = -1
  for i in 0..<s.length() {
    match s[i].to_int() {
      0x3002 | 0xff01 | 0xff1f => ()
      33 | 46 | 63 if i + 1 == s.length() || s[i + 1] == ' ' => ()
      _ => continue
    }
    if first >= 0 {
      if i - first < 6 || i - first > 216 {
        return None
      }
      return Some((s[:i + 1].to_owned(), first))
    }
    if i > 96 {
      return None
    }
    first = i + 1
    if first < s.length() && s[first] == ' ' {
      first += 1
    }
  }
  None
}

///|
fn measure_suffix(s : String, t : @citation.NumberToken) -> String? {
  if t.end <= t.start || t.end >= s.length() {
    return None
  }
  if s[t.end - 1].to_int() is (37 | 0xff05 | 0x2030) {
    if s[t.end].to_int()
      is (32 | 44 | 46 | 33 | 63 | 0x3002 | 0xff0c | 0xff01 | 0xff1f) ||
      s[t.end].to_int() is (0x3400..<=0x9fff) {
      return Some("")
    }
    return None
  }
  let start = if s[t.end] == ' ' { t.end + 1 } else { t.end }
  if start >= s.length() {
    return None
  }
  for
    unit in [
      "毫米", "厘米", "千米", "千克", "毫克", "微米", "毫秒", "毫升",
      "摄氏度", "米", "秒", "克", "mm", "cm", "km", "µm", "μm", "nm", "kg",
      "mg", "mL", "ms", "°C", "Hz", "dB", "m", "g",
    ] {
    if !s[start:].has_prefix(unit[:]) {
      continue
    }
    let end = start + unit.length()
    if end >= s.length() {
      continue
    }
    let c = s[end].to_int()
    if c is (32 | 44 | 46 | 33 | 63 | 0x3002 | 0xff0c | 0xff01 | 0xff1f) ||
      (unit[0].to_int() is (0x3400..<=0x9fff) && c is (0x3400..<=0x9fff)) {
      return Some(s[t.end:end].to_owned())
    }
  }
  None
}

///|
/// Pass the two unedited page tails immediately *after* matching
/// selections, each at most 512 UTF-16 units. Require matching prose
/// up to the second sentence stop, with exactly one number edit in
/// the second segment. Only a small set of literal unit suffixes is
/// supported. Do not use absence of a result to infer unchanged text.
pub fn following_measure(earlier : String, later : String) -> FollowingMeasure? {
  guard measure_window(earlier) is Some((a, i)) else { return None }
  guard measure_window(later) is Some((b, j)) else { return None }
  if i != j || a[:i] != b[:j] {
    return None
  }
  guard @citation.number_edit(a, b) is Some(change) else { return None }
  let x = change.before
  let y = change.after
  if x.start < i || x.start - i > 112 {
    return None
  }
  if x.start > i {
    let c = a[x.start - 1].to_int()
    if !(c == 32 || c is (0x3400..<=0x9fff)) {
      return None
    }
    if c == 32 &&
      x.start >= 2 &&
      a[x.start - 2].to_int() is (43 | 45 | 0x2212 | 48..<=57) {
      return None
    }
  }
  guard measure_suffix(a, x) is Some(u) else { return None }
  guard measure_suffix(b, y) is Some(v) else { return None }
  if u != v {
    return None
  }
  Some({
    previous: a[i:].to_owned(),
    revised: b[i:].to_owned(),
    before: x.text + u,
    after: y.text + v,
  })
}
