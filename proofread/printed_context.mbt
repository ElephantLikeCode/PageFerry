///|
/// Return literal, space-normalized context for human review. Reject any
/// other word split inside the window, even if the letters look identical.
/// Neither a matched snippet nor a matching word identifies an occurrence.
fn literal_flank(input : String, before : Bool) -> String? {
  guard project(input) is Some(part) else { return None }
  let n = part.plain.length()
  let size = 72
  if n < size {
    return None
  }
  let start = if before { n - size } else { 0 }
  if part.printed_breaks.any(i => i >= start && i <= start + size) {
    return None
  }
  // Only a known delimiter can bound the highlighted word. In particular
  // a selected suffix of a longer compound must not pass this test.
  let unit = part.plain[if before { n - 1 } else { 0 }].to_int()
  let boundary = if before {
    unit is (32 | 34 | 39 | 40 | 91 | 0x2018 | 0x201c)
  } else {
    unit
    is (32 | 33 | 34 | 39 | 41 | 44 | 46 | 58 | 59 | 63 | 93 | 0x2019 | 0x201d)
  }
  if !boundary {
    return None
  }
  Some(part.plain[start:start + size].to_owned())
}

///|
/// If the same complete printed compound crosses one line boundary and
/// nothing else in the immediate context changed, return a reading copy
/// with exactly 72 UTF-16 code units on each side. It is not a page span.
/// Check the PDF geometry, section and any competing candidates separately.
pub fn printed_context(
  earlier : Neighbourhood,
  revised : Neighbourhood,
) -> Neighbourhood? {
  guard compound_line(earlier.selected, revised.selected) is Some(word) else {
    return None
  }
  guard literal_flank(earlier.before, true) is Some(before) else { return None }
  guard literal_flank(earlier.after, false) is Some(after) else { return None }
  if literal_flank(revised.before, true) != Some(before) ||
    literal_flank(revised.after, false) != Some(after) {
    return None
  }
  Some({ before, selected: word.head + word.tail, after, })
}
