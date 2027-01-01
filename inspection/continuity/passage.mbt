///|
/// A small mark may occur in several places, even though its enclosing
/// passage occurs only once. The highlighted letters stay literal. The
/// two adjoining pieces are checked separately so the boundary between a
/// mark and an almost identical copy cannot slide by a word.
#derive(Eq, Debug)
pub enum Passage {
  Uncertain
  Bounded
  Extended
}

///|
/// An ASCII layout space after an internal hyphen in alphabetic text
/// may be a PDF text-run join. Never delete the dash or a letter, merge
/// bare words, or touch the gaps inside signs, quantities or identifiers.
fn block_text(s : String) -> String? {
  guard print_run(s) is Some(line) else { return None }
  let b = StringBuilder()
  for i in 0..<line.length() {
    if line[i] == ' ' &&
      i >= 3 &&
      i + 2 < line.length() &&
      dash(line[i - 1].to_int()) &&
      latin(line[i - 3].to_int()) &&
      latin(line[i - 2].to_int()) &&
      latin(line[i + 1].to_int()) &&
      latin(line[i + 2].to_int()) {
      continue
    }
    b.write_view(line[i:i + 1])
  }
  Some(b.to_string())
}

///|
/// A boundary must look like an actual sentence edge in both prints.
/// In particular 21.5, Fig. 2, e.g., version strings and initials
/// are not taken as proof of a boundary.
fn prose_end(t : String, i : Int32) -> Bool {
  let n = t[i].to_int()
  if n is (0x3002 | 0xff01 | 0xff1f) {
    return true
  }
  if !(n is (46 | 33 | 63)) ||
    i < 4 ||
    i + 2 >= t.length() ||
    t[i + 1] != ' ' ||
    !(t[i + 2].to_int() is (65..<=90)) {
    return false
  }
  for j in (i - 4)..<i {
    if !(t[j].to_int() is (97..<=122)) {
      return false
    }
  }
  true
}

///|
/// Look for a sufficiently long common suffix on the left and common
/// prefix on the right. Count letters as well as visible characters.
/// A short first match or punctuation alone cannot certify the block.
fn common_flank(x : String, y : String, left : Bool) -> (Int32, Bool) {
  let mut i = 0
  let mut visible = 0
  let mut letters = 0
  let mut sentence = false
  while i < x.length() && i < y.length() {
    let a = if left { x.length() - 1 - i } else { i }
    let b = if left { y.length() - 1 - i } else { i }
    if x[a] != y[b] {
      break
    }
    if !separator(x[a].to_int()) {
      visible += 1
    }
    if ordinary(x[a].to_int()) {
      letters += 1
    }
    if prose_end(x, a) &&
      prose_end(y, b) &&
      (left || x[a].to_int() > 127 || x[a + 2] == y[b + 2]) {
      sentence = true
    }
    i += 1
  }
  if letters < 24 {
    (0, false)
  } else {
    (visible, sentence)
  }
}

///|
/// These windows do not by themselves authorize an export. The caller
/// must separately establish two unique anchors in *both* works, stable
/// publication identity, the same role, and reversible geometry.
pub fn passage(
  before : String,
  selected : String,
  after : String,
  new_before : String,
  proposed : String,
  new_after : String,
) -> Passage {
  guard block_text(selected) is Some(s) else { return Uncertain }
  guard block_text(proposed) is Some(t) else { return Uncertain }
  if s != t ||
    s.length() < 3 ||
    s.length() > 360 ||
    s[0] == ' ' ||
    s[s.length() - 1] == ' ' {
    return Uncertain
  }
  let mut letters = 0
  for i in 0..<s.length() {
    if ordinary(s[i].to_int()) {
      letters += 1
    }
  }
  if letters < 3 {
    return Uncertain
  }
  guard block_text(before) is Some(l) else { return Uncertain }
  guard block_text(new_before) is Some(nl) else { return Uncertain }
  guard block_text(after) is Some(r) else { return Uncertain }
  guard block_text(new_after) is Some(nr) else { return Uncertain }
  let (a, start) = common_flank(l, nl, true)
  let (b, stop) = common_flank(r, nr, false)
  if a < 48 || b < 48 || a + b < 128 {
    return Uncertain
  }
  if a >= 92 && b >= 92 {
    return Extended
  }
  if (a >= 92 || start) && (b >= 92 || stop) {
    Bounded
  } else {
    Uncertain
  }
}
