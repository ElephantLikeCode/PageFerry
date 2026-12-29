///|
/// Printed numerals can be headings or quantities. A single page does not
/// establish a folio. Only accept five independently extracted leaf numbers
/// in reading order, all agreeing with the physical sequence.
#export_name("folioSeries")
pub fn folio_series(
  center : Int32,
  a : String,
  b : String,
  c : String,
  d : String,
  e : String,
) -> Bool {
  if center < 3 || center > 9997 {
    return false
  }
  let items = [a, b, c, d, e]
  for i in 0..<5 {
    if items[i] != (center + i - 2).to_string() {
      return false
    }
  }
  true
}

///|
fn alphabetic(code : Int32) -> Bool {
  (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
}

///|
/// Require distinct prose on both sides. Punctuation, ordering, signs,
/// case, and printed word boundaries must round trip without edits.
fn flank(s : String, other : String) -> Bool {
  if s != other || s.length() < 80 || s.length() > 300 {
    return false
  }
  let mut letters = 0
  let mut words = 0
  let mut word = false
  for i in 0..<s.length() {
    let c = s[i].to_int()
    let inside = alphabetic(c)
    if inside {
      letters += 1
      if !word {
        words += 1
      }
    }
    if c < 32 || (c >= 8234 && c <= 8238) || (c >= 8294 && c <= 8297) {
      return false
    }
    word = inside
  }
  letters >= 50 && words >= 7
}

///|
#export_name("pairedPassage")
pub fn paired_passage(
  quote : String,
  other : String,
  start : String,
  finish : String,
  before : String,
  after : String,
) -> Bool {
  if quote.length() < 18 ||
    quote.length() > 1500 ||
    quote != other ||
    start == finish {
    return false
  }
  let mut count = 0
  for i in 0..<quote.length() {
    if alphabetic(quote[i].to_int()) {
      count += 1
    }
  }
  count >= 12 && flank(start, before) && flank(finish, after)
}

///|
/// Only the metadata line is allowed to change. The caller checks the
/// physical title page, a stable two-line title, the abstract heading,
/// a unique target and a verified selection before this decision.
#export_name("abstractRecord")
pub fn abstract_record(
  first : String,
  second : String,
  next_first : String,
  next_second : String,
  heading : String,
  next_heading : String,
  anchor : String,
  next_anchor : String,
) -> Bool {
  if first != next_first ||
    second != next_second ||
    first.length() < 16 ||
    second.length() < 12 ||
    first.length() + second.length() < 48 ||
    first.length() + second.length() > 340 ||
    first == second ||
    heading != next_heading ||
    (heading != "Abstract" && heading != "ABSTRACT") ||
    anchor.length() < 48 ||
    anchor != next_anchor {
    return false
  }
  let mut count = 0
  for i in 0..<first.length() {
    if alphabetic(first[i].to_int()) {
      count += 1
    }
  }
  count >= 12
}
