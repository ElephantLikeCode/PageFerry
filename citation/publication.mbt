///|
/// Only evidence of a change in the edition line. The title, source
/// identity, quotation, page and geometry still have to be checked.
#derive(Eq)
pub(all) enum EditionChange {
  Publication
  Dateline
}

///|
/// Accept a canonical positive ASCII page number. The digit limit also
/// bounds every intermediate arithmetic operation in the range parser.
fn positive(s : StringView, limit : Int32) -> Int32? {
  if s.length() == 0 || s.length() > limit || s[0] == '0' {
    return None
  }
  let mut value = 0
  for i in 0..<s.length() {
    let digit = s[i].to_int() - 48
    if digit < 0 || digit > 9 {
      return None
    }
    value = value * 10 + digit
  }
  Some(value)
}

///|
fn year(s : StringView) -> Int32? {
  match positive(s, 4) {
    Some(y) if 1900 <= y && y < 2100 => Some(y)
    _ => None
  }
}

///|
fn month_index(s : StringView) -> Int32? {
  match s {
    "January" => Some(0)
    "February" => Some(1)
    "March" => Some(2)
    "April" => Some(3)
    "May" => Some(4)
    "June" => Some(5)
    "July" => Some(6)
    "August" => Some(7)
    "September" => Some(8)
    "October" => Some(9)
    "November" => Some(10)
    "December" => Some(11)
    _ => None
  }
}

///|
/// Strict proleptic Gregorian date, with no platform clock, timezone or
/// automatic overflow from 31 April into May.
fn preprint_day(line : String) -> Int32? {
  guard line.has_prefix("Preprint ") else { return None }
  guard line[9:].split_once(" ") is Some((day, remaining)) else { return None }
  guard remaining.split_once(" ") is Some((name, y)) else { return None }
  guard positive(day, 2) is Some(d) else { return None }
  guard year(y) is Some(yr) else { return None }
  guard month_index(name) is Some(m) else { return None }
  let leap = yr % 4 == 0 && (yr % 100 != 0 || yr % 400 == 0)
  let feb = if leap { 29 } else { 28 }
  let days = [31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if d > days[m] {
    return None
  }
  let prev = yr - 1
  let mut n = prev * 365 + prev / 4 - prev / 100 + prev / 400 + d
  for i in 0..<m {
    n += days[i]
  }
  Some(n)
}

///|
fn venue(name : StringView) -> Bool {
  guard name.split_once(" ") is Some((id, y)) else { return false }
  if id.length() < 2 || id.length() > 21 || year(y) is None {
    return false
  }
  if !(id[0].to_int() is (65..<=90)) {
    return false
  }
  for i in 1..<id.length() {
    let c = id[i].to_int()
    if !alphabetic(c) && !(c is (48..<=57)) && c != 45 {
      return false
    }
  }
  true
}

///|
fn is_stamp(s : String) -> Bool {
  lexmatch s {
    (
      re"^((Under review|Published) as a (workshop|conference) paper at |Preprint [0-9][0-9]? [A-Z])",
      after=_,
    ) => true
    _ => false
  }
}

///|
/// An alert has a deliberately lower threshold than evidence for
/// automatic transfer. Even an invalid date must not be overlooked.
pub fn heading_alert(
  a : String,
  b : String,
  old_page : Int32,
  new_page : Int32,
  old_count : Int32,
  new_count : Int32,
) -> Bool {
  if a == b ||
    old_page < 0 ||
    new_page < 0 ||
    old_page >= old_count ||
    new_page >= new_count {
    return false
  }
  if old_page == 0 && new_page == 0 {
    return is_stamp(a) && is_stamp(b)
  }
  old_page != new_page &&
  old_count >= 5 &&
  new_count >= 5 &&
  a == (old_page + 1).to_string() &&
  b == (new_page + 1).to_string()
}

///|
/// Recognise a conference or workshop moving from review to publication
/// at the same venue and year, or a strictly later preprint within 1830 days.
pub fn edition_change(a : String, b : String) -> EditionChange? {
  if a == b || a.length() > 100 || b.length() > 100 {
    return None
  }
  if a.has_prefix("Under review ") && b.has_prefix("Published ") {
    let suffix = a[13:]
    if suffix != b[10:] {
      return None
    }
    for prefix in ["as a conference paper at ", "as a workshop paper at "] {
      if suffix.has_prefix(prefix[:]) && venue(suffix[prefix.length():]) {
        return Some(Publication)
      }
    }
    return None
  }
  guard preprint_day(a) is Some(early) else { return None }
  guard preprint_day(b) is Some(late) else { return None }
  if late > early && late - early <= 1830 {
    Some(Dateline)
  } else {
    None
  }
}

///|
/// A printed proceedings range can be used only with independently
/// observed numbers on the bottom of five consecutive physical sheets.
#derive(Eq, ToJson)
pub(all) struct Imprint {
  volume : String
  first : Int32
  last : Int32
}

///|
pub fn imprint(line : String) -> Imprint? {
  let prefix = "Proceedings of the "
  if !line.has_prefix(prefix[:]) || line.length() > 306 {
    return None
  }
  guard line[prefix.length():].split_once(" ") is Some((y, rest)) else {
    return None
  }
  guard year(y) is Some(_) else { return None }
  // A volume title can itself contain a comma. Parse the suffix after
  // the final delimiter, with exact punctuation everywhere else.
  let sep = ", pages "
  guard rest.rev_find(sep[:]) is Some(pos) else { return None }
  let name = rest[:pos]
  let n = name.char_length()
  if n < 15 || n > 120 {
    return None
  }
  for ch in name {
    if ch.is_ascii_digit() {
      return None
    }
  }
  let numbers = rest[pos + sep.length():]
  let pair = match numbers.split_once("–") {
    None => numbers.split_once("-")
    Some(p) => Some(p)
  }
  guard pair is Some((left, right)) else { return None }
  guard positive(left, 7) is Some(first) else { return None }
  guard positive(right, 7) is Some(last) else { return None }
  let volume = line[:line.length() - numbers.length()].to_owned()
  Some({ volume, first, last, })
}

///|
/// Reject changed volumes, collapsed ranges, inserted material or an
/// unexplained page-count difference. A cover sheet is permitted.
pub fn renumbered_range(a : Imprint, b : Imprint, n : Int32, m : Int32) -> Bool {
  let span = a.last - a.first
  a.first >= 1 &&
  b.first >= 1 &&
  a.last <= 9999999 &&
  b.last <= 9999999 &&
  a.volume == b.volume &&
  a.first != b.first &&
  span >= 4 &&
  b.last - b.first == span &&
  n > 0 &&
  m > 0 &&
  (span + 1 - n).abs() <= 1 &&
  (span + 1 - m).abs() <= 1
}
