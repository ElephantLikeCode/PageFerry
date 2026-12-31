///|
/// Neighbouring bracketed numbers printed after comparable excerpts.
/// Indices, numbered references and intervals can look the same on paper.
/// Do not convert to numbers, infer semantics or choose a destination.
priv struct PrintedBracket {
  prefix : String
  following : String
  left : String
  right : String
}

///|
fn spaces(s : String, i : Int32) -> Int32 {
  let mut k = i
  while k < s.length() && s[k] == ' ' {
    k += 1
  }
  k
}

///|
fn numeral(s : String, first : Int32) -> (String, Int32)? {
  let mut i = first
  if i < s.length() && s[i].to_int() is (43 | 45 | 0x2212) {
    i += 1
  }
  let a = i
  while i < s.length() && s[i].to_int() is (48..<=57) {
    i += 1
  }
  if i == a || i - a > 7 {
    return None
  }
  if i < s.length() && s[i] == '.' {
    i += 1
    let d = i
    while i < s.length() && s[i].to_int() is (48..<=57) {
      i += 1
    }
    if i == d || i - d > 7 {
      return None
    }
  }
  Some((s[first:i].to_owned(), i))
}

///|
fn bracket_text(raw : String) -> PrintedBracket? {
  if raw.length() > 220 || raw.is_empty() {
    return None
  }
  let buf = StringBuilder()
  let mut gap = false
  for c in raw {
    match c.to_int() {
      9 | 10 | 13 | 32 | 160 | 0x2009 | 0x202f | 0x3000 => gap = true
      0..<=31
      | 127..<=159
      | 0x061c
      | 0x200b..<=0x200f
      | 0x202a..<=0x202e
      | 0x2060..<=0x2069
      | 0xd800..<=0xdfff
      | 0xfffd
      | 0xfeff => return None
      _ => {
        if gap {
          buf.write_char(' ')
        }
        buf.write_char(c)
        gap = false
      }
    }
  }
  let s = buf.to_string()
  let mut at = 0
  let mut letters = 0
  for i in 0..<s.length() {
    match s[i].to_int() {
      91 => {
        if at > 0 || i > 96 || letters < 6 || i == 0 || s[i - 1] != ' ' {
          return None
        }
        at = i
      }
      65..<=90 | 97..<=122 | 0x3400..<=0x9fff => letters += 1
      93 | 33 | 63 | 46 | 0x3002 if at == 0 => return None
      _ => ()
    }
  }
  if at == 0 {
    return None
  }
  guard numeral(s, spaces(s, at + 1)) is Some((left, l)) else { return None }
  let comma = spaces(s, l)
  guard comma < s.length() && s[comma] == ',' else { return None }
  guard numeral(s, spaces(s, comma + 1)) is Some((right, r)) else {
    return None
  }
  let close = spaces(s, r)
  if close + 2 >= s.length() || s[close] != ']' || s[close + 1] != ' ' {
    return None
  }
  let mut end = close + 2
  while end < s.length() &&
        s[end].to_int() is (65..<=90 | 97..<=122 | 0x3400..<=0x9fff) {
    end += 1
  }
  if end - close < 4 || end - close > 30 {
    return None
  }
  if end < s.length() &&
    !(s[end].to_int() is (32 | 33 | 44 | 46 | 58 | 59 | 63 | 0x3002 | 0xff0c)) {
    return None
  }
  Some({
    prefix: s[:at].to_owned(),
    following: s[close + 2:end].to_owned(),
    left,
    right,
  })
}

///|
/// Pass the source's printed tail first, then tails from two to twelve
/// candidates. Return a compact [a, b] transcription for each passage only
/// if the same lead-in and next word accompany one differing pair. Keep
/// signs and decimal precision. Both multiple and missing matches are
/// reasons to inspect the page. No result implies no placement decision.
pub fn printed_pairs(tails : Array[String]) -> Array[String]? {
  guard tails.length() >= 3 && tails.length() <= 13 else { return None }
  guard bracket_text(tails[0]) is Some(model) else { return None }
  let labels = []
  let mut difference = false
  for tail in tails {
    guard bracket_text(tail) is Some(p) else { return None }
    if p.prefix != model.prefix || p.following != model.following {
      return None
    }
    if p.left != model.left || p.right != model.right {
      difference = true
    }
    labels.push("[" + p.left + ", " + p.right + "]")
  }
  if difference {
    Some(labels)
  } else {
    None
  }
}
