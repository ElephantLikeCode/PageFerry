///|
/// Independent evidence about the text around a proposed highlight.
/// A positive result does not establish document identity, page roles,
/// location uniqueness or the geometry of the annotation.
#derive(Eq, Debug)
pub enum Continuity {
  Inspect
  Retained
  SameLayoutText
  NeedsDistinctAnchors
}

///|
fn latin(n : Int32) -> Bool {
  n is (65..<=90 | 97..<=122)
}

///|
fn ordinary(n : Int32) -> Bool {
  latin(n) || n is (0x3400..<=0x9fff)
}

///|
fn separator(n : Int32) -> Bool {
  n is (9 | 10 | 13 | 32)
}

///|
fn dash(n : Int32) -> Bool {
  n is (45 | 0x2010)
}

///|
fn unavailable(n : Int32) -> Bool {
  n < 0x20 ||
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
  | 0xfff9..<=0xffff)
}

///|
/// The PDF text layer often inserts a space before a closing parenthesis
/// or a comma when a citation is a different text object. Ignore only
/// bounded punctuation gaps. Preserve signs, word spacing and digit groups.
fn layout_gap(s : String, i : Int32, j : Int32) -> Bool {
  if i == 0 || j >= s.length() || j - i > 2 {
    return false
  }
  let left = s[i - 1].to_int()
  let right = s[j].to_int()
  if (left is (40 | 91) && (ordinary(right) || right is (48..<=57))) ||
    (right is (41 | 93) && (ordinary(left) || left is (48..<=57))) {
    return true
  }
  if right is (44 | 59) && (ordinary(left) || left is (41 | 46 | 93)) {
    return j + 1 < s.length() && separator(s[j + 1].to_int())
  }
  if right == 59 && left is (48..<=57) && j + 1 < s.length() {
    return separator(s[j + 1].to_int())
  }
  false
}

///|
/// Preserve boundary spaces: the space immediately next to the selected
/// text is significant. Never remove a dash. Only ignore a physical line
/// break after an actual hyphen between letter pairs. Uncertain character
/// boundaries, private glyphs and invisible direction changes are declined.
fn print_run(s : String) -> String? {
  if s.length() == 0 || s.length() > 560 {
    return None
  }
  let b = StringBuilder()
  let mut i = 0
  while i < s.length() {
    let n = s[i].to_int()
    if separator(n) {
      let start = i
      while i < s.length() && separator(s[i].to_int()) {
        i += 1
      }
      if !layout_gap(s, start, i) {
        b.write_char(' ')
      }
      continue
    }
    if unavailable(n) {
      return None
    }
    b.write_view(s[i:i + 1])
    if dash(n) && i >= 2 && i + 3 < s.length() {
      let k = if s[i + 1] == '\r' { i + 2 } else { i + 1 }
      if k + 2 < s.length() &&
        s[k] == '\n' &&
        latin(s[i - 2].to_int()) &&
        latin(s[i - 1].to_int()) &&
        latin(s[k + 1].to_int()) &&
        latin(s[k + 2].to_int()) {
        i = k + 1
        continue
      }
    }
    i += 1
  }
  Some(b.to_string())
}

///|
/// A physical anchor extends past a single short phrase. A full stop
/// between digits cannot act as a sentence boundary, nor can a line
/// ending, column of numbers or a table of punctuation alone.
fn anchor(a : String, b : String, left : Bool) -> Int32 {
  let mut ink = 0
  let mut letters = 0
  let mut ends = 0
  let mut i = 0
  while i < a.length() && i < b.length() {
    let x = if left { a.length() - 1 - i } else { i }
    let y = if left { b.length() - 1 - i } else { i }
    let n = a[x].to_int()
    if n != b[y].to_int() {
      break
    }
    if !separator(n) {
      ink += 1
    }
    if ordinary(n) {
      letters += 1
    }
    let stop = n is (0x3002 | 0xff01 | 0xff1f) ||
      (
        n is (46 | 33 | 63) &&
        x + 1 < a.length() &&
        y + 1 < b.length() &&
        a[x + 1] == ' ' &&
        b[y + 1] == ' '
      )
    if stop {
      ends += 1
    }
    if ink >= 48 &&
      letters >= 24 &&
      (stop || (ink >= 64 && ends >= 2) || ink >= 108) {
      return 2
    }
    i += 1
  }
  if ink >= 54 && letters >= 30 {
    1
  } else {
    0
  }
}

///|
/// Check the same two-sided textual context in independent editions.
/// Pass untrimmed flanks touching the mark, and the literal text inside.
/// This function does not search or repair changed words. The caller must
/// still check both document identities, section roles, collisions, complete
/// coverage and the mapping between glyphs and PDF rectangles.
pub fn continuity(
  before : String,
  selected : String,
  after : String,
  new_before : String,
  proposed : String,
  new_after : String,
) -> Continuity {
  guard print_run(selected) is Some(mark) else { return Inspect }
  guard print_run(proposed) is Some(other) else { return Inspect }
  if mark != other ||
    mark.length() < 12 ||
    mark.length() > 360 ||
    mark[0] == ' ' ||
    mark[mark.length() - 1] == ' ' {
    return Inspect
  }
  let mut letters = 0
  for i in 0..<mark.length() {
    if ordinary(mark[i].to_int()) {
      letters += 1
    }
  }
  if letters < 9 {
    return Inspect
  }
  guard print_run(before) is Some(left) else { return Inspect }
  guard print_run(new_before) is Some(l) else { return Inspect }
  guard print_run(after) is Some(right) else { return Inspect }
  guard print_run(new_after) is Some(r) else { return Inspect }
  let a = anchor(left, l, true)
  let b = anchor(right, r, false)
  if a == 0 || b == 0 {
    return Inspect
  }
  if a == 1 || b == 1 {
    return NeedsDistinctAnchors
  }
  if proposed == selected {
    Retained
  } else {
    SameLayoutText
  }
}

///|
/// Compare both margins of the same literal selection. A high one-sided
/// score may come from a later quotation, a footnote or an author reply.
/// A better balanced alternative can only veto acceptance, never select a
/// different passage. The caller must first verify both exact quotations.
fn balance(
  lead : String,
  trail : String,
  before : String,
  after : String,
) -> Int32 {
  let mut l = 0
  let mut r = 0
  while l < 48 &&
        l < lead.length() &&
        l < before.length() &&
        lead[lead.length() - 1 - l] == before[before.length() - 1 - l] {
    l += 1
  }
  while r < 48 &&
        r < trail.length() &&
        r < after.length() &&
        trail[r] == after[r] {
    r += 1
  }
  if l < r {
    l
  } else {
    r
  }
}

///|
/// Inputs are adjacent *search* strings, without the selection itself.
/// Only a short, weak margin can be challenged. If another location
/// supports both sides for at least 24 characters and twice as much of
/// the weak margin, ask for inspection. This is never a positive match.
pub fn contested(
  lead : String,
  trail : String,
  chosen_lead : String,
  chosen_trail : String,
  other_lead : String,
  other_trail : String,
) -> Bool {
  let top = balance(lead, trail, chosen_lead, chosen_trail)
  if top >= 24 {
    return false
  }
  let alt = balance(lead, trail, other_lead, other_trail)
  alt >= 24 && alt >= 2 * top
}
