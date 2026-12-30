///|
/// Only the five common Latin f-ligatures. NFKC would also equate
/// superscripts, enclosed numbers, alternate symbols and unit signs.
/// The original characters never change in either PDF or the UI.
fn expand(s : String) -> String {
  let t = StringBuilder()
  for letter in s {
    match letter {
      'ﬀ' => t.write_string("ff")
      'ﬁ' => t.write_string("fi")
      'ﬂ' => t.write_string("fl")
      'ﬃ' => t.write_string("ffi")
      'ﬄ' => t.write_string("ffl")
      _ => t.write_char(letter)
    }
  }
  t.to_string()
}

///|
fn ascii(n : Int32) -> Bool {
  (n >= 65 && n <= 90) || (n >= 97 && n <= 122)
}

///|
/// A single presentation-form character, a mathematical variable, a
/// compatibility symbol or marks next to digits are never enough evidence.
fn inside_words(s : String) -> Bool {
  for j in 0..<s.length() {
    let x = s[j].to_int()
    if x < 64256 || x > 64260 {
      continue
    }
    let l = if j > 0 { s[j - 1].to_int() } else { 32 }
    let r = if j + 1 < s.length() { s[j + 1].to_int() } else { 32 }
    if !ascii(l) && !ascii(r) {
      return false
    }
    if (l >= 48 && l <= 57) || (r >= 48 && r <= 57) {
      return false
    }
  }
  true
}

///|
/// Test a *positive* change of encoding. Equality alone is not a reason
/// for lifting any existing caution. No spaces, signs or accents are folded.
#export_name("typeLigatures")
pub fn type_ligatures(a : String, b : String) -> Bool {
  if a == b ||
    a.length() < 4 ||
    b.length() < 4 ||
    a.length() > 6144 ||
    b.length() > 6144 {
    return false
  }
  inside_words(a) && inside_words(b) && expand(a) == expand(b)
}

///|
/// The two wings do not include the selection. Compare distinct contexts
/// on both sides, preserving word boundaries. This branch only reorders
/// review candidates. It cannot make one eligible for automatic writing.
fn extent(a : String, b : String, reverse : Bool) -> Int32 {
  let n = a.length()
  let m = b.length()
  let mut k = 0
  let mut spaces = 0
  let mut letters = 0
  while k < n && k < m && k < 112 {
    let x = if reverse { a[n - 1 - k] } else { a[k] }
    let y = if reverse { b[m - 1 - k] } else { b[k] }
    if x != y {
      break
    }
    let unit = x.to_int()
    if unit == 32 {
      spaces += 1
    }
    if ascii(unit) {
      letters += 1
    }
    k += 1
  }
  if spaces < 3 || letters < 21 {
    0
  } else {
    k
  }
}

///|
#export_name("printedWings")
pub fn printed_wings(
  before : String,
  after : String,
  left : String,
  right : String,
) -> Bool {
  let l = extent(expand(before), expand(left), true)
  let r = extent(expand(after), expand(right), false)
  l >= 40 && r >= 40 && l + r >= 120
}
