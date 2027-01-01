///|
/// A local certificate for a quote enclosed by two independent passages.
/// The host must check document identity, roles, *whole-document* uniqueness
/// of each flank and round-trip PDF geometry before using a positive result.
#derive(Eq, Debug)
pub enum Enclosure {
  Review
  Unchanged
  PunctuationSpacing
  CheckContext
}

///|
fn english(n : Int32) -> Bool {
  n is (65..<=90 | 97..<=122)
}

///|
fn letter(n : Int32) -> Bool {
  english(n) || n is (0x3400..<=0x9fff)
}

///|
fn separator(n : Int32) -> Bool {
  n is (9 | 10 | 13 | 32)
}

///|
fn gap_allowed(s : String, i : Int32, j : Int32) -> Bool {
  if i == 0 || j >= s.length() || j - i > 2 {
    return false
  }
  let x = s[i - 1].to_int()
  let y = s[j].to_int()
  // Closing commas in an author list. A digit grouping is never a gap.
  if y == 44 && (letter(x) || x == 41 || x == 93) {
    return j + 1 == s.length() || separator(s[j + 1].to_int())
  }
  if y == 41 || y == 93 {
    return letter(x) || x is (48..<=57)
  }
  if x == 40 || x == 91 {
    return letter(y) || y is (48..<=57)
  }
  // A printed hyphen is retained at exactly the same position. Permit
  // a single gap after it only between letters, never before a digit.
  if (x == 45 || x == 0x2010) &&
    j - i == 1 &&
    s[i] == ' ' &&
    i >= 2 &&
    j + 1 < s.length() &&
    english(s[i - 2].to_int()) &&
    english(y) &&
    english(s[j + 1].to_int()) {
    return true
  }
  // Two PDF text objects sometimes touch at an opening parenthesis.
  if y == 40 &&
    letter(x) &&
    j + 1 < s.length() &&
    (letter(s[j + 1].to_int()) || s[j + 1].to_int() is (48..<=57)) {
    return true
  }
  (x == 45 || x == 0x2010) &&
  i >= 2 &&
  j + 1 < s.length() &&
  (s[i] == '\n' || (s[i] == '\r' && s[j - 1] == '\n')) &&
  english(s[i - 2].to_int()) &&
  english(y) &&
  english(s[j + 1].to_int())
}

///|
fn layout(s : String) -> String? {
  if s.length() > 680 || s.length() < 1 {
    return None
  }
  let b = StringBuilder()
  let mut i = 0
  while i < s.length() {
    let n = s[i].to_int()
    if separator(n) {
      let lo = i
      while i < s.length() && separator(s[i].to_int()) {
        i += 1
      }
      if !gap_allowed(s, lo, i) {
        b.write_char(' ')
      }
    } else {
      if n < 32 ||
        n
        is (0x7f..<=0xa0
        | 0xad
        | 0x34f
        | 0x61c
        | 0x1680
        | 0x180e
        | 0x2000..<=0x200f
        | 0x2028..<=0x202f
        | 0x205f..<=0x206f
        | 0x3000
        | 0xd800..<=0xf8ff
        | 0xfe00..<=0xfe0f
        | 0xfeff
        | 0xfff9..<=0xffff) {
        return None
      }
      b.write_view(s[i:i + 1])
      i += 1
    }
  }
  Some(b.to_string())
}

///|
/// A number such as 1.25 and a reference like Fig. 2 do not end a sentence.
/// A run of two letters before a full stop is not enough to establish one.
fn stop(t : String, i : Int32) -> Bool {
  let n = t[i].to_int()
  if n == 0x3002 || n == 0xff01 || n == 0xff1f {
    return true
  }
  if i < 4 ||
    i + 2 >= t.length() ||
    t[i + 1] != ' ' ||
    !(t[i + 2].to_int() is (65..<=90)) {
    return false
  }
  if n == 33 || n == 63 {
    return true
  }
  if n != 46 {
    return false
  }
  for k in 1..<5 {
    if !english(t[i - k].to_int()) {
      return false
    }
  }
  true
}

///|
/// Match outwards. Abbreviations or punctuation beyond the first difference
/// cannot rescue a change to polarity, unit, subject or quantity in the clause.
fn reach(a : String, b : String, before : Bool) -> Int32 {
  let mut count = 0
  let mut alpha = 0
  let mut i = 0
  let mut closed = false
  while i < a.length() && i < b.length() {
    let p = if before { a.length() - 1 - i } else { i }
    let q = if before { b.length() - 1 - i } else { i }
    if a[p] != b[q] {
      break
    }
    if a[p] != ' ' {
      count += 1
    }
    if letter(a[p].to_int()) {
      alpha += 1
    }
    if stop(a, p) &&
      stop(b, q) &&
      (
        before ||
        a[p].to_int() > 127 ||
        (p + 2 < a.length() && q + 2 < b.length() && a[p + 2] == b[q + 2])
      ) {
      closed = true
    }
    i += 1
  }
  if count < 36 || alpha < 18 {
    return 0
  }
  if closed || (count >= 112 && i + 4 >= a.length() && i + 4 >= b.length()) {
    return count
  }
  -count
}

///|
/// Preserve the spelling of figures and inequalities on both sides when a
/// sentence is truncated. The application also checks explicit qualifier words.
fn measures(s : String) -> String {
  let out = StringBuilder()
  let mut i = 0
  while i < s.length() {
    let n = s[i].to_int()
    if n is (48..<=57) {
      let start = i
      while i < s.length() && s[i].to_int() is (48..<=57) {
        i += 1
      }
      out.write_char('#')
      out.write_view(s[start:i])
    } else {
      if n
        is (37
        | 43
        | 60
        | 61
        | 62
        | 0xb0
        | 0xb1
        | 0x2030
        | 0x2212
        | 0x2260
        | 0x2264
        | 0x2265) {
        out.write_view(s[i:i + 1])
      }
      i += 1
    }
  }
  out.to_string()
}

///|
/// The outer decision is conservative even if the document contains exactly
/// one occurrence of a short word. An unchanged word alone is not evidence.
pub fn enclosure(
  before : String,
  quote : String,
  after : String,
  next_before : String,
  candidate : String,
  next_after : String,
) -> Enclosure {
  guard layout(quote) is Some(x) else { return Review }
  guard layout(candidate) is Some(y) else { return Review }
  if x != y || x.length() < 3 || x[0] == ' ' || x[x.length() - 1] == ' ' {
    return Review
  }
  let mut letters = 0
  for i in 0..<x.length() {
    if letter(x[i].to_int()) {
      letters += 1
    }
  }
  if letters < 3 {
    return Review
  }
  guard layout(before) is Some(l) else { return Review }
  guard layout(after) is Some(r) else { return Review }
  guard layout(next_before) is Some(u) else { return Review }
  guard layout(next_after) is Some(v) else { return Review }
  let a = reach(l, u, true)
  let b = reach(r, v, false)
  let total = a.abs() + b.abs()
  if a == 0 || b == 0 || total < 96 || (letters < 8 && total < 128) {
    return Review
  }
  if a < 0 || b < 0 {
    // Additional host-side vetoes apply to a truncated sentence.
    if letters < 12 ||
      total < 112 ||
      measures(l) != measures(u) ||
      measures(r) != measures(v) {
      return Review
    }
    return CheckContext
  }
  if quote == candidate {
    Unchanged
  } else {
    PunctuationSpacing
  }
}
